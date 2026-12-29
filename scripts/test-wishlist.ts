import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
function assert(name: string, cond: boolean) { if (!cond) throw new Error(`FAIL: ${name}`); console.log(`PASS ${name}`); }
const password = "TestPass123!";

async function register(name: string, email: string) {
  const res = await fetch(`${BASE}/api/auth/register`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, phone: "0700000001", password }) });
  const data: any = await res.json().catch(() => null); return { res, data };
}
async function login(email: string) {
  const res = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  const cookie = res.headers.get("set-cookie")?.split(";")[0] ?? "";
  const data: any = await res.json().catch(() => null); return { res, cookie, data };
}
function h(cookie: string) { return { Cookie: cookie, Origin: BASE, "content-type": "application/json" }; }

async function main() {
  const before = { users: await prisma.user.count(), products: await prisma.product.count(), orders: await prisma.order.count(), wishlist: await prisma.wishlist.count(), addresses: await prisma.address.count() };
  console.log("BASELINE", before);

  const runId = Date.now().toString(36);
  const emailA = `step8e-a-${runId}@example.com`;
  const emailB = `step8e-b-${runId}@example.com`;
  const rA = await register("8E A", emailA);
  const rB = await register("8E B", emailB);
  assert("register A 201", rA.res.status === 201);
  assert("register B 201", rB.res.status === 201);
  const userAId = rA.data?.id;
  const userBId = rB.data?.id;
  assert("userA id", typeof userAId === "string");
  assert("userB id", typeof userBId === "string");

  const a = await login(emailA);
  const b = await login(emailB);
  assert("login A", a.res.status === 200 && !!a.cookie);
  assert("login B", b.res.status === 200 && !!b.cookie);

  const product = await prisma.product.findFirst({ select: { id: true, slug: true } });
  if (!product) throw new Error("no product");

  // Guest 401
  {
    const r1 = await fetch(`${BASE}/api/account/wishlist`);
    assert("guest wishlist GET 401", r1.status === 401);
    const r2 = await fetch(`${BASE}/api/account/addresses`);
    assert("guest addresses GET 401", r2.status === 401);
  }

  // Wishlist add
  const add = await fetch(`${BASE}/api/account/wishlist`, { method: "POST", headers: h(a.cookie), body: JSON.stringify({ productId: product.id }) });
  const addData: any = await add.json().catch(() => null);
  assert("wishlist add 201", add.status === 201);
  const wishlistId = addData?.item?.id;
  assert("wishlist item id", typeof wishlistId === "string");

  // duplicate ignored/idempotent
  const dup = await fetch(`${BASE}/api/account/wishlist`, { method: "POST", headers: h(a.cookie), body: JSON.stringify({ productId: product.id }) });
  const dupData: any = await dup.json().catch(() => null);
  assert("wishlist duplicate 200/201 not error", dup.status === 200);
  assert("wishlist duplicate created=false", dupData?.created === false);

  // list shows
  const list = await fetch(`${BASE}/api/account/wishlist`, { headers: h(a.cookie) });
  const listData: any = await list.json().catch(() => null);
  assert("wishlist list contains item", Array.isArray(listData?.items) && listData.items.some((i: any) => i.productId === product.id));

  // B cannot delete A's wishlist (B doesn't have it -> 404; ownership enforced by query)
  const delOther = await fetch(`${BASE}/api/account/wishlist/${encodeURIComponent(product.id)}`, { method: "DELETE", headers: h(b.cookie) });
  assert("B cannot delete A wishlist 404", delOther.status === 404);

  // remove A
  const rem = await fetch(`${BASE}/api/account/wishlist/${encodeURIComponent(product.id)}`, { method: "DELETE", headers: h(a.cookie) });
  assert("wishlist remove 200", rem.status === 200);

  // merge endpoint (guest localStorage merge simulation)
  const merge = await fetch(`${BASE}/api/account/wishlist/merge`, { method: "POST", headers: h(a.cookie), body: JSON.stringify({ productIds: [product.id, product.id, "not-a-real-id"] }) });
  const mergeData: any = await merge.json().catch(() => null);
  assert("merge 200", merge.status === 200);
  assert("merge ignores duplicates/invalid ids", typeof mergeData?.merged === "number");
  const afterMerge = await prisma.wishlist.findMany({ where: { userId: userAId, productId: product.id } });
  assert("merge resulted in single wishlist row", afterMerge.length === 1);
  await prisma.wishlist.deleteMany({ where: { id: { in: afterMerge.map((x) => x.id) } } });

  // Address CRUD + default logic
  const a1Res = await fetch(`${BASE}/api/account/addresses`, { method: "POST", headers: h(a.cookie), body: JSON.stringify({ label: "Home", fullName: "A One", phone: "0700000001", city: "Kampala", area: "Ntinda", addressLine: "Plot 1", isDefault: true }) });
  const a1d: any = await a1Res.json().catch(() => null);
  assert("address create 201", a1Res.status === 201);
  const addr1 = a1d?.item?.id;
  assert("addr1 id", typeof addr1 === "string");

  const a2Res = await fetch(`${BASE}/api/account/addresses`, { method: "POST", headers: h(a.cookie), body: JSON.stringify({ label: "Office", fullName: "A Two", phone: "0700000002", city: "Entebbe", area: "Town", addressLine: "Plot 2", isDefault: true }) });
  const a2d: any = await a2Res.json().catch(() => null);
  assert("address2 create 201", a2Res.status === 201);
  const addr2 = a2d?.item?.id;
  assert("addr2 id", typeof addr2 === "string");

  const listA = await fetch(`${BASE}/api/account/addresses`, { headers: h(a.cookie) });
  const listAData: any = await listA.json().catch(() => null);
  const addr1After = listAData.items.find((x: any) => x.id === addr1);
  const addr2After = listAData.items.find((x: any) => x.id === addr2);
  assert("only one default (addr2 default)", addr2After?.isDefault === true && addr1After?.isDefault === false);

  // B cannot access/delete A address
  const bDel = await fetch(`${BASE}/api/account/addresses/${addr1}`, { method: "DELETE", headers: h(b.cookie) });
  assert("B cannot delete A address 404", bDel.status === 404);
  const bPatch = await fetch(`${BASE}/api/account/addresses/${addr1}`, { method: "PATCH", headers: h(b.cookie), body: JSON.stringify({ label: "x" }) });
  assert("B cannot patch A address 404", bPatch.status === 404);

  // checkout autofill data fields present
  assert("address has autofill fields", typeof addr2After.fullName === "string" && typeof addr2After.phone === "string" && typeof addr2After.city === "string" && typeof addr2After.addressLine === "string");

  // cleanup ONLY exact IDs created by this run
  await prisma.address.deleteMany({ where: { id: { in: [addr1, addr2] } } });
  await prisma.wishlist.deleteMany({ where: { userId: { in: [userAId, userBId] } } });
  // remove any wishlist items created by merge for userA (exact user id)
  await prisma.wishlist.deleteMany({ where: { userId: userAId } });
  await prisma.user.deleteMany({ where: { id: { in: [userAId, userBId] } } });

  const after = { users: await prisma.user.count(), products: await prisma.product.count(), orders: await prisma.order.count(), wishlist: await prisma.wishlist.count(), addresses: await prisma.address.count() };
  console.log("AFTER", after);
  assert("baseline counts restored", JSON.stringify(before) === JSON.stringify(after));
  console.log("ALL WISHLIST/ADDRESS TESTS PASSED");
}

main().catch(async (e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
