import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3100";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const runId = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
const password = "TestPass123!";

const createdUserIds: string[] = [];
const createdReviewIds: string[] = [];
const createdOrderIds: string[] = [];
const originalStocks = new Map<string, number>();

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}
function pass(name: string, detail?: string) {
  console.log(`PASS ${name}${detail ? ` — ${detail}` : ""}`);
}
function getSessionCookie(res: Response): string | null {
  const cookies = res.headers.getSetCookie?.() ?? [];
  for (const cookie of cookies) {
    if (cookie.startsWith("session=")) {
      const value = cookie.split(";")[0].slice("session=".length);
      return value.length > 0 ? value : null;
    }
  }
  return null;
}
async function waitForServer() {
  for (let i = 0; i < 90; i++) {
    try {
      const res = await fetch(`${BASE}/`);
      if (res.status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Server not ready at ${BASE}`);
}
async function register(email: string, name: string) {
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, phone: "0700000000", password }),
  });
  const data: any = await res.json().catch(() => null);
  assert(res.status === 201, `register ${email} expected 201 got ${res.status}: ${JSON.stringify(data)}`);
  const cookie = getSessionCookie(res);
  assert(cookie, `register ${email} missing session cookie`);
  const id = (data?.id ?? data?.user?.id) as string;
  assert(typeof id === "string", "register should return user id");
  createdUserIds.push(id);
  return { id, cookie: cookie as string };
}
async function login(email: string) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data: any = await res.json().catch(() => null);
  assert(res.status === 200, `login ${email} expected 200 got ${res.status}: ${JSON.stringify(data)}`);
  const cookie = getSessionCookie(res);
  assert(cookie, `login ${email} missing session cookie`);
  const id = (data?.user?.id ?? data?.id) as string;
  return { id, cookie: cookie as string };
}
async function api(path: string, opts: { method?: string; cookie?: string; body?: unknown } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(opts.cookie ? { Cookie: `session=${opts.cookie}` } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const data: any = await res.json().catch(() => null);
  return { res, data, text: async () => "" };
}
async function getText(path: string) {
  const res = await fetch(`${BASE}${path}`);
  const text = await res.text();
  return { status: res.status, text };
}

async function main() {
  const baseline = {
    users: await prisma.user.count(),
    products: await prisma.product.count(),
    orders: await prisma.order.count(),
    reviews: await prisma.review.count(),
  };
  console.log("BASELINE", baseline);
  await waitForServer();

  const superReg = await register(`step7c-super-${runId}@example.com`, "Review Super");
  const customerA = await register(`step7c-custa-${runId}@example.com`, "Review CustomerA");
  const customerB = await register(`step7c-custb-${runId}@example.com`, "Review CustomerB");
  const staffReg = await register(`step7c-staff-${runId}@example.com`, "Review Staff");

  const [superRole, staffRole] = await Promise.all([
    prisma.role.findUnique({ where: { name: "SUPER_ADMIN" }, select: { id: true } }),
    prisma.role.findUnique({ where: { name: "STAFF" }, select: { id: true } }),
  ]);
  assert(superRole && staffRole, "roles exist");
  await prisma.user.update({ where: { id: superReg.id }, data: { roleId: superRole!.id } });
  await prisma.user.update({ where: { id: staffReg.id }, data: { roleId: staffRole!.id } });
  const superAdmin = await login(`step7c-super-${runId}@example.com`);
  const staff = await login(`step7c-staff-${runId}@example.com`);
  pass("setup users", "SUPER_ADMIN + 2 CUSTOMERS + STAFF");

  const product = await prisma.product.findFirst({
    where: { isActive: true, variants: { some: { isActive: true, stock: { gte: 2 } } } },
    select: { id: true, slug: true, name: true, variants: { where: { isActive: true, stock: { gte: 2 } }, select: { id: true, stock: true, price: true }, take: 1 } },
  });
  assert(product && product.variants[0], "need an active product with stock");
  const variant = product.variants[0];
  originalStocks.set(variant.id, variant.stock);
  pass("select product", `${product.slug}`);

  // guest cannot review
  {
    const { res } = await api("/api/reviews", { method: "POST", body: { productId: product.id, rating: 5, comment: "Great product!" } });
    assert(res.status === 401, `guest review expected 401 got ${res.status}`);
    pass("guest cannot create review (401)");
  }

  // validation
  {
    const bads = [
      { body: { productId: product.id, rating: 0, comment: "Great product!" }, label: "rating 0" },
      { body: { productId: product.id, rating: 6, comment: "Great product!" }, label: "rating 6" },
      { body: { productId: product.id, rating: 5, comment: "short" }, label: "comment too short" },
    ];
    for (const bad of bads) {
      const { res } = await api("/api/reviews", { method: "POST", cookie: customerA.cookie, body: bad.body });
      assert(res.status === 400, `${bad.label} expected 400 got ${res.status}`);
    }
    pass("rating/comment validation rejects bad input");
  }

  // create review (PENDING)
  let reviewAId = "";
  {
    const { res, data } = await api("/api/reviews", {
      method: "POST",
      cookie: customerA.cookie,
      body: { productId: product.id, rating: 5, title: "Loved it", comment: "Really solid quality and fast delivery." },
    });
    assert(res.status === 201, `create review expected 201 got ${res.status}: ${JSON.stringify(data)}`);
    assert(data.review.status === "PENDING", `new review should be PENDING got ${data.review.status}`);
    reviewAId = data.review.id;
    createdReviewIds.push(reviewAId);
    pass("logged-in customer can create review (PENDING)");
  }

  // duplicate blocked
  {
    const { res } = await api("/api/reviews", {
      method: "POST",
      cookie: customerA.cookie,
      body: { productId: product.id, rating: 4, comment: "Another review attempt." },
    });
    assert(res.status === 409, `duplicate review expected 409 got ${res.status}`);
    pass("duplicate review blocked");
  }

  // pending hidden on product page
  {
    const { status, text } = await getText(`/product/${product.slug}`);
    assert(status === 200, `product page expected 200 got ${status}`);
    assert(!text.includes("Really solid quality and fast delivery."), "pending review should not be visible on product page");
    pass("pending review not shown publicly");
  }

  // edit own review resets to PENDING
  {
    const { res, data } = await api(`/api/reviews/${reviewAId}`, {
      method: "PATCH",
      cookie: customerA.cookie,
      body: { rating: 4, title: "Updated", comment: "Updated comment that is long enough." },
    });
    assert(res.status === 200, `edit review expected 200 got ${res.status}: ${JSON.stringify(data)}`);
    assert(data.review.status === "PENDING", "edited review should reset to PENDING");
    pass("edit own review resets to PENDING");
  }

  // cannot edit others review
  {
    const { res } = await api(`/api/reviews/${reviewAId}`, {
      method: "PATCH",
      cookie: customerB.cookie,
      body: { rating: 1, title: "Hack", comment: "Trying to edit someone else review." },
    });
    assert(res.status === 403, `edit others review expected 403 got ${res.status}`);
    pass("cannot edit another user's review");
  }

  // CUSTOMER cannot moderate
  {
    const { res } = await api(`/api/admin/reviews/${reviewAId}`, { method: "PATCH", cookie: customerA.cookie, body: { status: "APPROVED" } });
    assert(res.status === 403, `CUSTOMER moderate expected 403 got ${res.status}`);
    pass("CUSTOMER cannot moderate reviews (403)");
  }

  // STAFF can moderate (approve)
  {
    const { res, data } = await api(`/api/admin/reviews/${reviewAId}`, { method: "PATCH", cookie: staff.cookie, body: { status: "APPROVED" } });
    assert(res.status === 200, `STAFF approve expected 200 got ${res.status}: ${JSON.stringify(data)}`);
    assert(data.review.status === "APPROVED", "review should be APPROVED");
    pass("STAFF can approve review");
  }

  // approved shown on product page
  {
    const { status, text } = await getText(`/product/${product.slug}`);
    assert(status === 200, `product page expected 200 got ${status}`);
    assert(text.includes("Updated comment that is long enough."), "approved review should be visible");
    assert(text.includes("4.0 out of 5") || text.includes("4.0"), "average rating should be visible");
    pass("approved review visible on product page");
  }

  // average math with second review
  let reviewBId = "";
  {
    // create verified purchase for customerB: make a paid/delivered order containing product
    const order = await prisma.order.create({
      data: {
        orderNumber: `ORD-TEST-${runId}-REV`,
        userId: customerB.id,
        customerName: "Review CustomerB",
        phone: "0700000000",
        address: "Kampala",
        subtotal: variant.price,
        shippingFee: 0,
        discountAmount: 0,
        total: variant.price,
        status: "DELIVERED",
        paymentStatus: "PAID",
        items: { create: [{ productId: product.id, variantId: variant.id, productName: product.name, variantLabel: "Test", priceAtPurchase: variant.price, quantity: 1, lineTotal: variant.price }] },
      },
      select: { id: true },
    });
    createdOrderIds.push(order.id);
    await prisma.productVariant.update({ where: { id: variant.id }, data: { stock: { decrement: 1 } } });

    const { res, data } = await api("/api/reviews", {
      method: "POST",
      cookie: customerB.cookie,
      body: { productId: product.id, rating: 2, comment: "Not what I expected but acceptable." },
    });
    assert(res.status === 201, `second review create expected 201 got ${res.status}: ${JSON.stringify(data)}`);
    reviewBId = data.review.id;
    createdReviewIds.push(reviewBId);

    const reviewB = await prisma.review.findUnique({ where: { id: reviewBId }, select: { orderId: true } });
    assert(reviewB?.orderId === order.id, "verified badge orderId should be linked for PAID/DELIVERED order containing product");
    pass("verified purchase badge linked to qualifying order");

    const approve = await api(`/api/admin/reviews/${reviewBId}`, { method: "PATCH", cookie: staff.cookie, body: { status: "APPROVED" } });
    assert(approve.res.status === 200, "approve second review failed");

    const summary = await prisma.review.aggregate({ where: { productId: product.id, status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } });
    const avg = summary._avg.rating ?? 0;
    assert(summary._count._all >= 2, "expected at least 2 approved reviews");
    // Our two reviews are 4 and 2 => average 3.0 (there may be others if any exist, but only ours exist in clean baseline)
    assert(Math.abs(avg - 3.0) < 0.01, `average math expected 3.0 got ${avg}`);
    pass("average rating math correct", `avg=${avg} count=${summary._count._all}`);
  }

  // reject hides review
  {
    const { res } = await api(`/api/admin/reviews/${reviewBId}`, { method: "PATCH", cookie: superAdmin.cookie, body: { status: "REJECTED" } });
    assert(res.status === 200, `reject expected 200 got ${res.status}`);
    const page = await getText(`/product/${product.slug}`);
    assert(!page.text.includes("Not what I expected but acceptable."), "rejected review should be hidden");
    pass("rejected review hidden from product page");
  }

  // cleanup
  console.log("CLEANUP start");
  await prisma.review.deleteMany({ where: { id: { in: createdReviewIds } } });
  for (const orderId of createdOrderIds) {
    await prisma.orderItem.deleteMany({ where: { orderId } });
    await prisma.order.deleteMany({ where: { id: orderId } });
  }
  for (const [id, stock] of originalStocks.entries()) {
    await prisma.productVariant.update({ where: { id }, data: { stock } }).catch(() => {});
  }
  for (const userId of createdUserIds) {
    await prisma.review.deleteMany({ where: { userId } });
    await prisma.order.updateMany({ where: { userId }, data: { userId: null } });
    await prisma.user.deleteMany({ where: { id: userId } });
  }

  const after = {
    users: await prisma.user.count(),
    products: await prisma.product.count(),
    orders: await prisma.order.count(),
    reviews: await prisma.review.count(),
  };
  console.log("AFTER", after);
  assert(after.users === baseline.users, `users mismatch ${after.users} != ${baseline.users}`);
  assert(after.products === baseline.products, `products mismatch ${after.products} != ${baseline.products}`);
  assert(after.orders === baseline.orders, `orders mismatch ${after.orders} != ${baseline.orders}`);
  assert(after.reviews === baseline.reviews, `reviews mismatch ${after.reviews} != ${baseline.reviews}`);
  pass("cleanup restored baseline counts");
  console.log("ALL REVIEW TESTS PASSED");
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect().catch(() => {}); });
