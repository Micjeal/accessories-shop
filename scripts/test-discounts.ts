import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3100";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const runId = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
const marker = `Step7B-${runId}`;
const password = "TestPass123!";
const emailCustomer = `step7b-cust-${runId}@example.com`;
const emailManager = `step7b-mgr-${runId}@example.com`;
const emailStaff = `step7b-staff-${runId}@example.com`;

const createdOrderIds: string[] = [];
const createdDiscountIds: string[] = [];
const createdUserIds: string[] = [];
const originalStocks = new Map<string, number>();
const originalUsedCounts = new Map<string, number>();

type VariantRow = { id: string; price: number; stock: number; product: { id: string; name: string; isActive: boolean } };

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
  for (let i = 0; i < 60; i++) {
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
  const id = (data?.user?.id ?? data?.id) as string;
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
  assert(typeof id === 'string', 'login should return user id');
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
  return { res, data };
}
async function postOrder(body: unknown, cookie?: string) {
  return api("/api/orders", { method: "POST", cookie, body });
}
function rememberStock(id: string, stock: number) {
  if (!originalStocks.has(id)) originalStocks.set(id, stock);
}
function rememberUsedCount(id: string, usedCount: number) {
  if (!originalUsedCounts.has(id)) originalUsedCounts.set(id, usedCount);
}
async function createDiscountAs(cookie: string, payload: Record<string, unknown>) {
  const { res, data } = await api("/api/admin/discounts", { method: "POST", cookie, body: payload });
  return { res, data };
}

async function main() {
  const baseline = {
    users: await prisma.user.count(),
    products: await prisma.product.count(),
    orders: await prisma.order.count(),
    discounts: await prisma.discount.count(),
    redemptions: await prisma.discountRedemption.count(),
  };
  console.log("BASELINE", baseline);
  await waitForServer();

  // create role users
  const superReg = await register(`step7b-super-${runId}@example.com`, "Discount Super");
  const customer = await register(emailCustomer, "Discount Customer");
  const managerReg = await register(emailManager, "Discount Manager");
  const staffReg = await register(emailStaff, "Discount Staff");

  const superRole = await prisma.role.findUnique({ where: { name: "SUPER_ADMIN" }, select: { id: true } });
  const managerRole = await prisma.role.findUnique({ where: { name: "MANAGER" }, select: { id: true } });
  const staffRole = await prisma.role.findUnique({ where: { name: "STAFF" }, select: { id: true } });
  assert(superRole && managerRole && staffRole, "SUPER_ADMIN/MANAGER/STAFF roles exist");
  await prisma.user.update({ where: { id: superReg.id }, data: { roleId: superRole!.id } });
  await prisma.user.update({ where: { id: managerReg.id }, data: { roleId: managerRole!.id } });
  await prisma.user.update({ where: { id: staffReg.id }, data: { roleId: staffRole!.id } });
  const superAdmin = await login(`step7b-super-${runId}@example.com`);
  const manager = await login(emailManager);
  const staff = await login(emailStaff);
  pass("setup role users", "SUPER_ADMIN + MANAGER + STAFF + CUSTOMER");

  // pick two variants with enough stock
  const variants = await prisma.productVariant.findMany({
    where: { isActive: true, stock: { gte: 5 }, product: { isActive: true } },
    orderBy: [{ stock: "desc" }, { createdAt: "asc" }],
    take: 2,
    select: { id: true, price: true, stock: true, product: { select: { id: true, name: true, isActive: true } } },
  }) as VariantRow[];
  assert(variants.length >= 2, "need 2 active variants with stock >= 5");
  const [v1, v2] = variants;
  rememberStock(v1.id, v1.stock);
  rememberStock(v2.id, v2.stock);
  const subtotal = v1.price * 1 + v2.price * 1;
  pass("select variants", `subtotal=${subtotal}`);

  // Permission tests (admin discount APIs)
  const samplePayload = {
    code: `DENY${runId.slice(-4)}`.toUpperCase(),
    description: marker,
    type: "PERCENT",
    value: 10,
    minOrderTotal: null,
    maxDiscount: null,
    startsAt: null,
    endsAt: null,
    usageLimit: null,
    isActive: true,
  };

  {
    const { res } = await createDiscountAs(customer.cookie, { ...samplePayload, code: `CUST${runId.slice(-4)}`.toUpperCase() });
    assert(res.status === 403, `CUSTOMER create discount expected 403 got ${res.status}`);
    pass("CUSTOMER cannot create discount (403)");
  }
  {
    const { res } = await createDiscountAs(staff.cookie, { ...samplePayload, code: `STAF${runId.slice(-4)}`.toUpperCase() });
    assert(res.status === 403, `STAFF create discount expected 403 got ${res.status}`);
    pass("STAFF cannot create discount (403)");
  }
  {
    const { res } = await api("/api/admin/discounts", { method: "POST", body: { ...samplePayload, code: `OUT${runId.slice(-4)}`.toUpperCase() } });
    assert(res.status === 401, `logged-out create discount expected 401 got ${res.status}`);
    pass("logged-out cannot create discount (401)");
  }

  // MANAGER create/update allowed
  let managerDiscountId = "";
  {
    const code = `MGR${runId.slice(-5)}`.toUpperCase();
    const { res, data } = await createDiscountAs(manager.cookie, { ...samplePayload, code, value: 5 });
    assert(res.status === 201, `MANAGER create expected 201 got ${res.status}: ${JSON.stringify(data)}`);
    managerDiscountId = data.discount.id;
    createdDiscountIds.push(managerDiscountId);
    pass("MANAGER can create discount");
  }
  {
    const { res, data } = await api(`/api/admin/discounts/${managerDiscountId}`, {
      method: "PATCH",
      cookie: manager.cookie,
      body: { ...samplePayload, code: `MGR${runId.slice(-5)}`.toUpperCase(), value: 6, description: marker + " updated" },
    });
    assert(res.status === 200, `MANAGER update expected 200 got ${res.status}: ${JSON.stringify(data)}`);
    pass("MANAGER can update discount");
  }
  {
    const { res } = await api(`/api/admin/discounts/${managerDiscountId}`, { method: "DELETE", cookie: manager.cookie });
    assert(res.status === 403, `MANAGER delete expected 403 got ${res.status}`);
    pass("MANAGER cannot delete discount (403)");
  }
  {
    const { res } = await api(`/api/admin/discounts/${managerDiscountId}`, { method: "DELETE", cookie: staff.cookie });
    assert(res.status === 403, `STAFF delete expected 403 got ${res.status}`);
    pass("STAFF cannot delete discount (403)");
  }
  {
    const { res } = await api(`/api/admin/discounts/${managerDiscountId}`, { method: "DELETE" });
    assert(res.status === 401, `logged-out delete expected 401 got ${res.status}`);
    pass("logged-out cannot delete discount (401)");
  }

  // Create discounts for order tests (as SUPER_ADMIN)
  async function makeDiscount(payload: Record<string, unknown>) {
    const { res, data } = await createDiscountAs(superAdmin.cookie, { description: marker, isActive: true, startsAt: null, endsAt: null, usageLimit: null, minOrderTotal: null, maxDiscount: null, ...payload });
    assert(res.status === 201, `create discount ${payload.code} expected 201 got ${res.status}: ${JSON.stringify(data)}`);
    createdDiscountIds.push(data.discount.id);
    rememberUsedCount(data.discount.id, data.discount.usedCount ?? 0);
    return data.discount;
  }

  const percent = await makeDiscount({ code: `PCT${runId.slice(-5)}`.toUpperCase(), type: "PERCENT", value: 10 });
  const fixed = await makeDiscount({ code: `FIX${runId.slice(-5)}`.toUpperCase(), type: "FIXED", value: 5000 });
  const capped = await makeDiscount({ code: `CAP${runId.slice(-5)}`.toUpperCase(), type: "PERCENT", value: 50, maxDiscount: 3000 });
  const expired = await makeDiscount({ code: `EXP${runId.slice(-5)}`.toUpperCase(), type: "PERCENT", value: 10, endsAt: new Date(Date.now() - 3600_000).toISOString() });
  const notStarted = await makeDiscount({ code: `FUT${runId.slice(-5)}`.toUpperCase(), type: "PERCENT", value: 10, startsAt: new Date(Date.now() + 3600_000).toISOString() });
  const inactive = await makeDiscount({ code: `OFF${runId.slice(-5)}`.toUpperCase(), type: "PERCENT", value: 10, isActive: false });
  const minTotal = await makeDiscount({ code: `MIN${runId.slice(-5)}`.toUpperCase(), type: "FIXED", value: 1000, minOrderTotal: subtotal + 999999 });
  const limited = await makeDiscount({ code: `LIM${runId.slice(-5)}`.toUpperCase(), type: "FIXED", value: 1000, usageLimit: 1 });

  // valid percent (guest checkout)
  {
    const expectedDiscount = Math.floor((subtotal * 10) / 100);
    const { res, data } = await postOrder({
      customerName: "Guest Percent",
      phone: "0700000001",
      address: "Kampala",
      discountCode: percent.code,
      items: [{ variantId: v1.id, quantity: 1 }, { variantId: v2.id, quantity: 1 }],
    });
    assert(res.status === 201, `valid percent expected 201 got ${res.status}: ${JSON.stringify(data)}`);
    createdOrderIds.push(data.orderId);
    assert(data.subtotal === subtotal, `percent subtotal mismatch ${data.subtotal} != ${subtotal}`);
    assert(data.discountAmount === expectedDiscount, `percent discount mismatch ${data.discountAmount} != ${expectedDiscount}`);
    assert(data.total === subtotal - expectedDiscount, `percent total mismatch`);
    assert(data.discountCode === percent.code, "percent code snapshot mismatch");
    const order = await prisma.order.findUnique({ where: { id: data.orderId }, select: { discountId: true, discountAmount: true, discountCode: true, subtotal: true, total: true } });
    assert(order?.discountId === percent.id, "order discountId not saved");
    assert(order?.discountAmount === expectedDiscount, "order discountAmount not saved");
    const redemption = await prisma.discountRedemption.findUnique({ where: { orderId: data.orderId } });
    assert(redemption?.amountSaved === expectedDiscount, "redemption amount mismatch");
    assert(redemption?.userId === null, "guest redemption should have null userId");
    const disc = await prisma.discount.findUnique({ where: { id: percent.id }, select: { usedCount: true } });
    assert(disc?.usedCount === 1, `percent usedCount expected 1 got ${disc?.usedCount}`);
    pass("valid percent discount (guest) + redemption + usedCount increment");
  }

  // valid fixed (logged-in)
  {
    const { res, data } = await postOrder({
      customerName: "Logged Fixed",
      phone: "0700000002",
      address: "Kampala",
      discountCode: fixed.code.toLowerCase(), // case-insensitive input
      items: [{ variantId: v1.id, quantity: 1 }, { variantId: v2.id, quantity: 1 }],
    }, customer.cookie);
    assert(res.status === 201, `valid fixed expected 201 got ${res.status}: ${JSON.stringify(data)}`);
    createdOrderIds.push(data.orderId);
    assert(data.discountAmount === 5000, `fixed discount mismatch ${data.discountAmount}`);
    assert(data.total === subtotal - 5000, "fixed total mismatch");
    const redemption = await prisma.discountRedemption.findUnique({ where: { orderId: data.orderId } });
    assert(redemption?.userId === customer.id, "logged-in redemption userId mismatch");
    pass("valid fixed discount (logged-in, lowercase code) + redemption user");
  }

  // maxDiscount cap
  {
    const raw = Math.floor((subtotal * 50) / 100);
    const expected = Math.min(raw, 3000);
    const { res, data } = await postOrder({
      customerName: "Cap Test",
      phone: "0700000003",
      address: "Kampala",
      discountCode: capped.code,
      items: [{ variantId: v1.id, quantity: 1 }, { variantId: v2.id, quantity: 1 }],
    });
    assert(res.status === 201, `cap expected 201 got ${res.status}: ${JSON.stringify(data)}`);
    createdOrderIds.push(data.orderId);
    assert(data.discountAmount === expected, `cap discount mismatch ${data.discountAmount} != ${expected} (raw ${raw})`);
    assert(data.discountAmount <= 3000, "cap exceeded");
    pass("percent maxDiscount cap applied", `raw=${raw} capped=${data.discountAmount}`);
  }

  // expired / not started / inactive / min total / invalid
  {
    const base = { customerName: "Bad Discount", phone: "0700000004", address: "Kampala", items: [{ variantId: v1.id, quantity: 1 }] };
    for (const [label, code] of [["expired", expired.code], ["not yet started", notStarted.code], ["inactive", inactive.code], ["min total not met", minTotal.code]] as const) {
      const { res, data } = await postOrder({ ...base, discountCode: code });
      assert(res.status === 400, `${label} expected 400 got ${res.status}: ${JSON.stringify(data)}`);
      assert(typeof data?.error === "string" && data.error.length > 0, `${label} missing error`);
      pass(`reject ${label}`, data.error);
    }
    const { res, data } = await postOrder({ ...base, discountCode: "NOPE12345" });
    assert(res.status === 400, `invalid code expected 400 got ${res.status}`);
    assert(data.error === "This discount code could not be applied.", `invalid code message leak: ${data.error}`);
    pass("invalid code returns generic error");
  }

  // usage limit reached
  {
    const base = { customerName: "Limit Test", phone: "0700000005", address: "Kampala", discountCode: limited.code, items: [{ variantId: v1.id, quantity: 1 }] };
    const first = await postOrder(base);
    assert(first.res.status === 201, `limit first use expected 201 got ${first.res.status}: ${JSON.stringify(first.data)}`);
    createdOrderIds.push(first.data.orderId);
    pass("usage-limited discount first use succeeds");

    const second = await postOrder(base);
    assert(second.res.status === 400 || second.res.status === 409, `limit second use expected 400/409 got ${second.res.status}: ${JSON.stringify(second.data)}`);
    pass("usage limit reached rejected", second.data?.error);
  }

  // tampered discountAmount/total ignored (server computes real totals)
  {
    const { res, data } = await postOrder({
      customerName: "Tamper Test",
      phone: "0700000006",
      address: "Kampala",
      discountCode: fixed.code,
      discountAmount: 999999,
      total: 1,
      subtotal: 1,
      items: [{ variantId: v1.id, quantity: 1 }, { variantId: v2.id, quantity: 1 }],
    });
    assert(res.status === 201, `tampered order expected 201 got ${res.status}: ${JSON.stringify(data)}`);
    createdOrderIds.push(data.orderId);
    assert(data.discountAmount === 5000, `tampered discountAmount was accepted: ${data.discountAmount}`);
    assert(data.total === subtotal - 5000, `tampered total was accepted: ${data.total}`);
    assert(data.subtotal === subtotal, `tampered subtotal was accepted: ${data.subtotal}`);
    pass("tampered discountAmount/total/subtotal ignored");
  }

  // cancel restores usage exactly once
  {
    const cancelCode = `CNL${runId.slice(-5)}`.toUpperCase();
    const cancelDisc = await makeDiscount({ code: cancelCode, type: "FIXED", value: 1000, usageLimit: 1 });
    const before = await prisma.discount.findUnique({ where: { id: cancelDisc.id }, select: { usedCount: true } });
    assert(before?.usedCount === 0, "cancel test precondition usedCount=0");

    const placed = await postOrder({
      customerName: "Cancel Usage",
      phone: "0700000007",
      address: "Kampala",
      discountCode: cancelCode,
      items: [{ variantId: v1.id, quantity: 1 }],
    });
    assert(placed.res.status === 201, `cancel test place expected 201 got ${placed.res.status}: ${JSON.stringify(placed.data)}`);
    createdOrderIds.push(placed.data.orderId);

    const afterPlace = await prisma.discount.findUnique({ where: { id: cancelDisc.id }, select: { usedCount: true } });
    assert(afterPlace?.usedCount === 1, `usedCount after place expected 1 got ${afterPlace?.usedCount}`);

    // cancel once
    const cancel1 = await api(`/api/admin/orders/${placed.data.orderId}`, {
      method: "PATCH",
      cookie: superAdmin.cookie,
      body: { status: "CANCELLED" },
    });
    assert(cancel1.res.status === 200, `cancel1 expected 200 got ${cancel1.res.status}: ${JSON.stringify(cancel1.data)}`);
    const afterCancel1 = await prisma.discount.findUnique({ where: { id: cancelDisc.id }, select: { usedCount: true } });
    assert(afterCancel1?.usedCount === 0, `usedCount after first cancel expected 0 got ${afterCancel1?.usedCount}`);
    const redemption = await prisma.discountRedemption.findUnique({ where: { orderId: placed.data.orderId } });
    assert(redemption, "redemption record should remain after cancel");
    pass("cancel restores discount usage once");

    // cancel again (already cancelled) - should not decrement again
    const cancel2 = await api(`/api/admin/orders/${placed.data.orderId}`, {
      method: "PATCH",
      cookie: superAdmin.cookie,
      body: { status: "CANCELLED" },
    });
    assert(cancel2.res.status === 200, `cancel2 expected 200 got ${cancel2.res.status}: ${JSON.stringify(cancel2.data)}`);
    const afterCancel2 = await prisma.discount.findUnique({ where: { id: cancelDisc.id }, select: { usedCount: true } });
    assert(afterCancel2?.usedCount === 0, `usedCount after second cancel expected 0 got ${afterCancel2?.usedCount}`);
    pass("second cancel does not restore usage again");
  }

  // existing order flow without discount still works
  {
    const { res, data } = await postOrder({
      customerName: "No Discount",
      phone: "0700000008",
      address: "Kampala",
      items: [{ variantId: v1.id, quantity: 1 }],
    });
    assert(res.status === 201, `no-discount order expected 201 got ${res.status}: ${JSON.stringify(data)}`);
    createdOrderIds.push(data.orderId);
    assert(data.discountAmount === 0, `no-discount discountAmount expected 0 got ${data.discountAmount}`);
    assert(data.discountCode === null, `no-discount code expected null got ${data.discountCode}`);
    assert(data.total === data.subtotal, "no-discount total should equal subtotal");
    pass("existing order flow without discount still works");
  }

  // validate endpoint basic sanity (public)
  {
    const { res, data } = await api("/api/discounts/validate", {
      method: "POST",
      body: { code: percent.code, items: [{ variantId: v1.id, quantity: 1 }] },
    });
    assert(res.status === 200, `validate expected 200 got ${res.status}: ${JSON.stringify(data)}`);
    assert(data.ok === true, "validate ok true");
    assert(data.discountAmount > 0, "validate discountAmount > 0");
    pass("public discount validate endpoint works");
  }

  // cleanup
  console.log("CLEANUP start");
  // delete redemptions/orders/discounts created by this test
  for (const orderId of createdOrderIds) {
    await prisma.discountRedemption.deleteMany({ where: { orderId } });
    await prisma.orderItem.deleteMany({ where: { orderId } });
    await prisma.order.deleteMany({ where: { id: orderId } });
  }
  for (const discountId of createdDiscountIds) {
    await prisma.discountRedemption.deleteMany({ where: { discountId } });
    await prisma.discount.deleteMany({ where: { id: discountId } });
  }
  // restore stocks
  for (const [id, stock] of originalStocks.entries()) {
    await prisma.productVariant.update({ where: { id }, data: { stock } }).catch(() => {});
  }
  // remove test users
  for (const userId of createdUserIds) {
    await prisma.order.updateMany({ where: { userId }, data: { userId: null } });
    await prisma.user.deleteMany({ where: { id: userId } });
  }

  const after = {
    users: await prisma.user.count(),
    products: await prisma.product.count(),
    orders: await prisma.order.count(),
    discounts: await prisma.discount.count(),
    redemptions: await prisma.discountRedemption.count(),
  };
  console.log("AFTER", after);
  assert(after.users === baseline.users, `users baseline mismatch ${after.users} != ${baseline.users}`);
  assert(after.products === baseline.products, `products baseline mismatch ${after.products} != ${baseline.products}`);
  assert(after.orders === baseline.orders, `orders baseline mismatch ${after.orders} != ${baseline.orders}`);
  assert(after.discounts === baseline.discounts, `discounts baseline mismatch ${after.discounts} != ${baseline.discounts}`);
  assert(after.redemptions === baseline.redemptions, `redemptions baseline mismatch ${after.redemptions} != ${baseline.redemptions}`);
  pass("cleanup restored baseline counts");

  console.log("ALL DISCOUNT TESTS PASSED");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect().catch(() => {});
  });
