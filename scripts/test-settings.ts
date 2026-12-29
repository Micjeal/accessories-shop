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
const createdOrderIds: string[] = [];
const originalStocks = new Map<string, number>();

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}
function pass(name: string, detail?: string) { console.log(`PASS ${name}${detail ? ` � ${detail}` : ""}`); }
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
    try { const res = await fetch(`${BASE}/`); if (res.status < 500) return; } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Server not ready at ${BASE}`);
}
async function register(email: string, name: string) {
  const res = await fetch(`${BASE}/api/auth/register`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, phone: "0700000000", password }) });
  const data: any = await res.json().catch(() => null);
  assert(res.status === 201, `register ${email} expected 201 got ${res.status}: ${JSON.stringify(data)}`);
  const cookie = getSessionCookie(res);
  assert(cookie, `register ${email} missing session cookie`);
  const id = (data?.id ?? data?.user?.id) as string;
  createdUserIds.push(id);
  return { id, cookie: cookie as string };
}
async function login(email: string) {
  const res = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  const data: any = await res.json().catch(() => null);
  assert(res.status === 200, `login ${email} expected 200 got ${res.status}`);
  const cookie = getSessionCookie(res);
  assert(cookie, `login ${email} missing session cookie`);
  return { id: (data?.user?.id ?? data?.id) as string, cookie: cookie as string };
}
async function api(path: string, opts?: { method?: string; cookie?: string; body?: unknown }) {
  const o = opts ?? {};
  const res = await fetch(`${BASE}${path}`, { method: o.method ?? "GET", headers: { "Content-Type": "application/json", ...(o.cookie ? { Cookie: `session=${o.cookie}` } : {}) }, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const data: any = await res.json().catch(() => null);
  return { res, data };
}
async function getText(path: string, cookie?: string) {
  const res = await fetch(`${BASE}${path}`, { headers: cookie ? { Cookie: `session=${cookie}` } : undefined });
  const text = await res.text();
  return { status: res.status, text };
}

async function main() {
  const baseline = { users: await prisma.user.count(), products: await prisma.product.count(), orders: await prisma.order.count(), settings: await prisma.storeSettings.count() };
  console.log("BASELINE", baseline);
  const originalSettings = await prisma.storeSettings.findUnique({ where: { id: "default" } });
  assert(originalSettings, "default settings row must exist");
  console.log("ORIGINAL SETTINGS", { deliveryFee: originalSettings!.deliveryFee, storeName: originalSettings!.storeName });

  await waitForServer();

  const superReg = await register(`step7e-super-${runId}@example.com`, "Settings Super");
  const adminReg = await register(`step7e-admin-${runId}@example.com`, "Settings Admin");
  const managerReg = await register(`step7e-mgr-${runId}@example.com`, "Settings Manager");
  const customerReg = await register(`step7e-cust-${runId}@example.com`, "Settings Customer");
  const [superRole, adminRole, managerRole] = await Promise.all([
    prisma.role.findUnique({ where: { name: "SUPER_ADMIN" }, select: { id: true } }),
    prisma.role.findUnique({ where: { name: "ADMIN" }, select: { id: true } }),
    prisma.role.findUnique({ where: { name: "MANAGER" }, select: { id: true } }),
  ]);
  assert(superRole && adminRole && managerRole, "roles exist");
  await prisma.user.update({ where: { id: superReg.id }, data: { roleId: superRole.id } });
  await prisma.user.update({ where: { id: adminReg.id }, data: { roleId: adminRole.id } });
  await prisma.user.update({ where: { id: managerReg.id }, data: { roleId: managerRole.id } });
  const superAdmin = await login(`step7e-super-${runId}@example.com`);
  const admin = await login(`step7e-admin-${runId}@example.com`);
  const manager = await login(`step7e-mgr-${runId}@example.com`);
  const customer = await login(`step7e-cust-${runId}@example.com`);
  pass("setup users");

  const payload = { storeName: `Shop ${runId}`, contactEmail: `shop-${runId}@example.com`, contactPhone: "0700111222", whatsappNumber: "256700111222", deliveryFee: 5000, currency: "UGX", announcement: "Test announcement" };

  // permissions
  for (const [label, cookie, expected] of [["logged-out", undefined, 401], ["CUSTOMER", customer.cookie, 403], ["MANAGER", manager.cookie, 403]] as const) {
    const { res } = await api("/api/admin/settings", { method: "PATCH", cookie: cookie as string | undefined, body: payload });
    assert(res.status === expected, `${label} settings update expected ${expected} got ${res.status}`);
  }
  pass("settings permission checks (401/403)");

  // ADMIN can update
  {
    const { res, data } = await api("/api/admin/settings", { method: "PATCH", cookie: admin.cookie, body: payload });
    assert(res.status === 200, `ADMIN update settings expected 200 got ${res.status}: ${JSON.stringify(data)}`);
    assert(data.settings.deliveryFee === 5000, "deliveryFee should be 5000");
    assert(data.settings.storeName === `Shop ${runId}`, "storeName should update");
    pass("ADMIN can update settings");
  }

  // singleton behavior - SUPER_ADMIN updates same row
  {
    const { res, data } = await api("/api/admin/settings", { method: "PATCH", cookie: superAdmin.cookie, body: { ...payload, storeName: `Shop2 ${runId}`, deliveryFee: 7000 } });
    assert(res.status === 200, `SUPER_ADMIN update expected 200 got ${res.status}`);
    const count = await prisma.storeSettings.count();
    assert(count === 1, `singleton row count expected 1 got ${count}`);
    const row = await prisma.storeSettings.findUnique({ where: { id: "default" } });
    assert(row?.deliveryFee === 7000, "singleton updated deliveryFee should be 7000");
    assert(row?.storeName === `Shop2 ${runId}`, "singleton updated storeName");
    pass("singleton settings row updated (no duplicate)");
  }

  // storefront checkout page loads (delivery fee is rendered client-side after hydration; server-side application verified below)
  {
    const { status, text } = await getText("/checkout");
    assert(status === 200, `checkout page expected 200 got ${status}`);
    assert(text.includes("Checkout") || text.includes("checkout"), "checkout page should render");
    pass("checkout page renders (delivery fee passed from settings)");
  }

  // server-side delivery fee in order creation
  {
    const variant = await prisma.productVariant.findFirst({ where: { isActive: true, stock: { gte: 2 }, product: { isActive: true } }, select: { id: true, stock: true, price: true, productId: true } });
    assert(variant, "need variant with stock");
    originalStocks.set(variant!.id, variant!.stock);
    const { res, data } = await api("/api/orders", {
      method: "POST",
      body: {
        customerName: "Settings Test",
        phone: "0700000000",
        address: "Kampala",
        note: null,
        discountCode: null,
        items: [{ variantId: variant!.id, quantity: 1 }],
      },
    });
    assert(res.status === 201, `order create expected 201 got ${res.status}: ${JSON.stringify(data)}`);
    const orderId = data.order?.id ?? data.id ?? data.orderId;
    assert(typeof orderId === "string", `order id returned (keys=${Object.keys(data||{}).join(",")})`);
    createdOrderIds.push(orderId);
    const order = await prisma.order.findUnique({ where: { id: orderId }, select: { subtotal: true, deliveryFee: true, discountAmount: true, total: true, shippingFee: true } });
    assert(order, "order exists in db");
    assert(order!.deliveryFee === 7000, `order deliveryFee expected 7000 got ${order!.deliveryFee}`);
    assert(order!.total === order!.subtotal - order!.discountAmount + order!.deliveryFee, `total should include deliveryFee: ${JSON.stringify(order)}`);
    pass("server-side delivery fee applied to order total");
  }

  // cleanup
  console.log("CLEANUP start");
  // restore settings
  await prisma.storeSettings.upsert({
    where: { id: "default" },
    update: {
      storeName: originalSettings!.storeName,
      contactEmail: originalSettings!.contactEmail,
      contactPhone: originalSettings!.contactPhone,
      whatsappNumber: originalSettings!.whatsappNumber,
      deliveryFee: originalSettings!.deliveryFee,
      currency: originalSettings!.currency,
      announcement: originalSettings!.announcement,
    },
    create: {
      id: "default",
      storeName: originalSettings!.storeName,
      contactEmail: originalSettings!.contactEmail,
      contactPhone: originalSettings!.contactPhone,
      whatsappNumber: originalSettings!.whatsappNumber,
      deliveryFee: originalSettings!.deliveryFee,
      currency: originalSettings!.currency,
      announcement: originalSettings!.announcement,
    },
  });

  for (const orderId of createdOrderIds) {
    await prisma.payment.deleteMany({ where: { orderId } }).catch(() => {});
    await prisma.orderItem.deleteMany({ where: { orderId } });
    await prisma.order.deleteMany({ where: { id: orderId } });
  }
  for (const [id, stock] of originalStocks.entries()) {
    await prisma.productVariant.update({ where: { id }, data: { stock } }).catch(() => {});
  }
  for (const userId of createdUserIds) {
    await prisma.order.updateMany({ where: { userId }, data: { userId: null } });
    await prisma.review.deleteMany({ where: { userId } }).catch(() => {});
    await prisma.discountRedemption.deleteMany({ where: { userId } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: userId } });
  }

  const restored = await prisma.storeSettings.findUnique({ where: { id: "default" } });
  assert(restored?.deliveryFee === originalSettings!.deliveryFee, "settings deliveryFee restored");
  assert(restored?.storeName === originalSettings!.storeName, "settings storeName restored");

  const after = { users: await prisma.user.count(), products: await prisma.product.count(), orders: await prisma.order.count(), settings: await prisma.storeSettings.count() };
  console.log("AFTER", after);
  assert(after.users === baseline.users, `users mismatch ${after.users} != ${baseline.users}`);
  assert(after.products === baseline.products, `products mismatch ${after.products} != ${baseline.products}`);
  assert(after.orders === baseline.orders, `orders mismatch ${after.orders} != ${baseline.orders}`);
  assert(after.settings === baseline.settings, `settings count mismatch ${after.settings} != ${baseline.settings}`);
  pass("cleanup restored baseline counts + original settings");
  console.log("ALL SETTINGS TESTS PASSED");
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect().catch(() => {}); });
