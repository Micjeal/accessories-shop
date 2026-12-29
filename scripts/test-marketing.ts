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
const createdBannerIds: string[] = [];
const createdSubscriberEmails: string[] = [];

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}
function pass(name: string, detail?: string) { console.log(`PASS ${name}${detail ? ` — ${detail}` : ""}`); }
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
  const baseline = { users: await prisma.user.count(), products: await prisma.product.count(), orders: await prisma.order.count(), banners: await prisma.banner.count(), subscribers: await prisma.newsletterSubscriber.count() };
  console.log("BASELINE", baseline);
  await waitForServer();

  const superReg = await register(`step7d-super-${runId}@example.com`, "Marketing Super");
  const managerReg = await register(`step7d-mgr-${runId}@example.com`, "Marketing Manager");
  const staffReg = await register(`step7d-staff-${runId}@example.com`, "Marketing Staff");
  const customerReg = await register(`step7d-cust-${runId}@example.com`, "Marketing Customer");
  const [superRole, managerRole, staffRole] = await Promise.all([
    prisma.role.findUnique({ where: { name: "SUPER_ADMIN" }, select: { id: true } }),
    prisma.role.findUnique({ where: { name: "MANAGER" }, select: { id: true } }),
    prisma.role.findUnique({ where: { name: "STAFF" }, select: { id: true } }),
  ]);
  assert(superRole && managerRole && staffRole, "roles exist");
  await prisma.user.update({ where: { id: superReg.id }, data: { roleId: superRole.id } });
  await prisma.user.update({ where: { id: managerReg.id }, data: { roleId: managerRole.id } });
  await prisma.user.update({ where: { id: staffReg.id }, data: { roleId: staffRole.id } });
  const superAdmin = await login(`step7d-super-${runId}@example.com`);
  const manager = await login(`step7d-mgr-${runId}@example.com`);
  const staff = await login(`step7d-staff-${runId}@example.com`);
  const customer = await login(`step7d-cust-${runId}@example.com`);
  pass("setup users");

  // permissions
  const bannerPayload = { title: `Hero ${runId}`, subtitle: "Sub", imageUrl: null, linkUrl: "/search", position: "HERO", isActive: true, sortOrder: 10, startsAt: null, endsAt: null };
  {
    const { res } = await api("/api/admin/banners", { method: "POST", cookie: staff.cookie, body: bannerPayload });
    assert(res.status === 403, `STAFF banner create expected 403 got ${res.status}`);
    pass("STAFF cannot create banner (403)");
  }
  {
    const { res } = await api("/api/admin/banners", { method: "POST", cookie: customer.cookie, body: bannerPayload });
    assert(res.status === 403, `CUSTOMER banner create expected 403 got ${res.status}`);
    pass("CUSTOMER cannot create banner (403)");
  }
  {
    const { res } = await api("/api/admin/banners", { method: "POST", body: bannerPayload });
    assert(res.status === 401, `logged-out banner create expected 401 got ${res.status}`);
    pass("logged-out cannot create banner (401)");
  }

  // MANAGER allowed
  let heroBannerId = "";
  {
    const { res, data } = await api("/api/admin/banners", { method: "POST", cookie: manager.cookie, body: bannerPayload });
    assert(res.status === 201, `MANAGER create banner expected 201 got ${res.status}: ${JSON.stringify(data)}`);
    heroBannerId = data.banner.id; createdBannerIds.push(heroBannerId);
    pass("MANAGER can create banner");
  }

  // unsafe link rejected
  {
    for (const bad of ["https://evil.com", "javascript:alert(1)", "//evil.com"]) {
      const { res } = await api("/api/admin/banners", { method: "POST", cookie: manager.cookie, body: { ...bannerPayload, title: `Bad ${bad}`, linkUrl: bad } });
      assert(res.status === 400, `unsafe link ${bad} expected 400 got ${res.status}`);
    }
    pass("unsafe/external banner links rejected");
  }

  // ordering / visibility banners
  let heroSecondId = "";
  let promoId = "";
  let inactiveId = "";
  let expiredId = "";
  let futureId = "";
  {
    const b2 = await api("/api/admin/banners", { method: "POST", cookie: superAdmin.cookie, body: { ...bannerPayload, title: `Hero First ${runId}`, sortOrder: 1 } });
    assert(b2.res.status === 201, `create hero banner 2 expected 201 got ${b2.res.status}`); heroSecondId = b2.data.banner.id; createdBannerIds.push(heroSecondId);
    const promo = await api("/api/admin/banners", { method: "POST", cookie: superAdmin.cookie, body: { ...bannerPayload, title: `Promo ${runId}`, position: "PROMO", sortOrder: 1, linkUrl: "/category/watches" } });
    assert(promo.res.status === 201, `create promo banner expected 201 got ${promo.res.status}`); promoId = promo.data.banner.id; createdBannerIds.push(promoId);
    const inactive = await api("/api/admin/banners", { method: "POST", cookie: superAdmin.cookie, body: { ...bannerPayload, title: `Inactive ${runId}`, isActive: false, sortOrder: 0 } });
    assert(inactive.res.status === 201, `create inactive banner expected 201 got ${inactive.res.status}`); inactiveId = inactive.data.banner.id; createdBannerIds.push(inactiveId);
    const expired = await api("/api/admin/banners", { method: "POST", cookie: superAdmin.cookie, body: { ...bannerPayload, title: `Expired ${runId}`, startsAt: new Date(Date.now()-3600_000*24).toISOString(), endsAt: new Date(Date.now()-3600_000).toISOString() } });
    assert(expired.res.status === 201, `create expired banner expected 201 got ${expired.res.status}`); expiredId = expired.data.banner.id; createdBannerIds.push(expiredId);
    const future = await api("/api/admin/banners", { method: "POST", cookie: superAdmin.cookie, body: { ...bannerPayload, title: `Future ${runId}`, startsAt: new Date(Date.now()+3600_000).toISOString(), endsAt: null } });
    assert(future.res.status === 201, `create future banner expected 201 got ${future.res.status}`); futureId = future.data.banner.id; createdBannerIds.push(futureId);
    pass("created banners for visibility/ordering checks");
  }

  // home page reflects active/in-date banners only and ordering
  {
    const { status, text } = await getText("/");
    assert(status === 200, `home expected 200 got ${status}`);
    // Hero: only the top active in-date HERO banner (lowest sortOrder) is shown as the hero.
    assert(text.includes(`Hero First ${runId}`), "top active hero banner should appear");
    assert(!text.includes(`>Hero ${runId}<`), "lower-priority hero banner should not be shown as the hero title");
    // The lower-priority hero (sortOrder 10) is active but not selected as the hero slot; it should not appear.
    // (Home renders only the single top HERO banner.)
    assert(text.includes(`Promo ${runId}`), "active promo banner should appear");
    assert(!text.includes(`Inactive ${runId}`), "inactive banner must be hidden");
    assert(!text.includes(`Expired ${runId}`), "expired banner must be hidden");
    assert(!text.includes(`Future ${runId}`), "future banner must be hidden");
    pass("home shows active in-date banners only; top HERO by sortOrder selected");
  }

  // newsletter
  const email = `step7d-news-${runId}@example.com`;
  createdSubscriberEmails.push(email);
  {
    const bad = await api("/api/newsletter", { method: "POST", body: { email: "not-an-email" } });
    assert(bad.res.status === 400, `invalid email expected 400 got ${bad.res.status}`);
    pass("invalid newsletter email rejected");
  }
  {
    const ok = await api("/api/newsletter", { method: "POST", body: { email } });
    assert(ok.res.status === 201, `newsletter subscribe expected 201 got ${ok.res.status}`);
    const dup = await api("/api/newsletter", { method: "POST", body: { email: email.toUpperCase() } });
    assert(dup.res.status === 200, `duplicate subscribe expected 200 got ${dup.res.status}`);
    assert(dup.data?.ok === true, "duplicate subscribe should return friendly ok");
    const count = await prisma.newsletterSubscriber.count({ where: { email } });
    assert(count === 1, `duplicate should not create extra row, count=${count}`);
    pass("newsletter valid subscribe + duplicate friendly success");
  }
  {
    // deactivate then re-subscribe
    const sub = await prisma.newsletterSubscriber.findUnique({ where: { email }, select: { id: true } });
    assert(sub, "subscriber exists");
    const deact = await api(`/api/admin/subscribers/${sub!.id}`, { method: "PATCH", cookie: manager.cookie, body: { isActive: false } });
    assert(deact.res.status === 200, `deactivate subscriber expected 200 got ${deact.res.status}`);
    const resub = await api("/api/newsletter", { method: "POST", body: { email } });
    assert(resub.res.status === 200, `reactivate subscribe expected 200 got ${resub.res.status}`);
    const after = await prisma.newsletterSubscriber.findUnique({ where: { email }, select: { isActive: true } });
    assert(after?.isActive === true, "subscriber should be reactivated");
    pass("subscriber deactivate + re-subscribe reactivates");
  }

  // STAFF marketing API 403
  {
    const { res } = await api("/api/admin/subscribers?format=csv", { method: "GET", cookie: staff.cookie });
    assert(res.status === 403, `STAFF subscribers expected 403 got ${res.status}`);
    pass("STAFF cannot access subscribers API (403)");
  }
  {
    const { res } = await api("/api/admin/subscribers?format=csv", { method: "GET", cookie: manager.cookie });
    assert(res.status === 200, `MANAGER subscribers csv expected 200 got ${res.status}`);
    pass("MANAGER can export subscribers CSV");
  }

  // cleanup
  console.log("CLEANUP start");
  await prisma.banner.deleteMany({ where: { id: { in: createdBannerIds } } });
  await prisma.newsletterSubscriber.deleteMany({ where: { email: { in: createdSubscriberEmails } } });
  for (const userId of createdUserIds) {
    await prisma.order.updateMany({ where: { userId }, data: { userId: null } });
    await prisma.user.deleteMany({ where: { id: userId } });
  }
  const after = { users: await prisma.user.count(), products: await prisma.product.count(), orders: await prisma.order.count(), banners: await prisma.banner.count(), subscribers: await prisma.newsletterSubscriber.count() };
  console.log("AFTER", after);
  assert(after.users === baseline.users, `users mismatch ${after.users} != ${baseline.users}`);
  assert(after.products === baseline.products, `products mismatch ${after.products} != ${baseline.products}`);
  assert(after.orders === baseline.orders, `orders mismatch ${after.orders} != ${baseline.orders}`);
  assert(after.banners === baseline.banners, `banners mismatch ${after.banners} != ${baseline.banners}`);
  assert(after.subscribers === baseline.subscribers, `subscribers mismatch ${after.subscribers} != ${baseline.subscribers}`);
  pass("cleanup restored baseline counts");
  console.log("ALL MARKETING TESTS PASSED");
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect().catch(() => {}); });
