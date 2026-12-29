import "dotenv/config";
import fs from "fs";
import path from "path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

function assert(name: string, cond: boolean) { if (!cond) throw new Error(`FAIL: ${name}`); console.log(`PASS ${name}`); }
const password = "TestPass123!";
async function register(name: string, email: string) {
  const res = await fetch(`${BASE}/api/auth/register`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, phone: "0700000000", password }) });
  const data: any = await res.json().catch(() => null);
  return { res, data };
}
async function login(email: string) {
  const res = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  const cookie = res.headers.get("set-cookie")?.split(";")[0] ?? "";
  const data: any = await res.json().catch(() => null);
  return { res, cookie, data };
}
function auth(cookie: string) { return { Cookie: cookie, Origin: BASE }; }

async function main() {
  const before = { users: await prisma.user.count(), products: await prisma.product.count(), orders: await prisma.order.count(), orderItems: await prisma.orderItem.count(), images: await prisma.productImage.count() };
  console.log("BASELINE", before);

  const runId = Date.now().toString(36);
  const adminEmail = `step8c-admin-${runId}@example.com`;
  const custEmail = `step8c-cust-${runId}@example.com`;
  const regAdmin = await register("Step8C Admin", adminEmail);
  const regCust = await register("Step8C Cust", custEmail);
  if (regAdmin.res.status !== 201 || regCust.res.status !== 201) throw new Error(`register failed ${regAdmin.res.status} ${regCust.res.status}`);
  const adminRole = await prisma.role.findUnique({ where: { name: "ADMIN" }, select: { id: true } });
  if (!adminRole) throw new Error("ADMIN role missing");
  const adminId = regAdmin.data?.user?.id ?? regAdmin.data?.id;
  if (!adminId) throw new Error("Could not determine admin user id: " + JSON.stringify(regAdmin.data));
  await prisma.user.update({ where: { id: adminId }, data: { roleId: adminRole.id } });
  const admin = await login(adminEmail);
  const cust = await login(custEmail);
  if (admin.res.status !== 200 || cust.res.status !== 200) throw new Error("login failed");

  const product = await prisma.product.findFirst({ select: { id: true } });
  if (!product) throw new Error("No product found");

  // logged out upload
  {
    const fd = new FormData();
    fd.append("file", new Blob(["hello"], { type: "image/png" }), "x.png");
    const res = await fetch(`${BASE}/api/admin/uploads`, { method: "POST", body: fd });
    assert("logged-out upload blocked 401", res.status === 401);
  }
  // customer cannot upload (no product:update)
  {
    const fd = new FormData();
    fd.append("file", new Blob(["hello"], { type: "image/png" }), "x.png");
    const res = await fetch(`${BASE}/api/admin/uploads`, { method: "POST", headers: auth(cust.cookie), body: fd });
    assert("customer upload blocked 403", res.status === 403);
  }
  // invalid type
  {
    const fd = new FormData();
    fd.append("file", new Blob(["hello"], { type: "text/plain" }), "x.txt");
    const res = await fetch(`${BASE}/api/admin/uploads`, { method: "POST", headers: auth(admin.cookie), body: fd });
    assert("invalid type rejected 400", res.status === 400);
  }
  // oversize
  {
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    const fd = new FormData();
    fd.append("file", new Blob([big], { type: "image/png" }), "big.png");
    const res = await fetch(`${BASE}/api/admin/uploads`, { method: "POST", headers: auth(admin.cookie), body: fd });
    assert("oversize rejected 400", res.status === 400);
  }
  // valid upload (local fallback mode expected; Cloudinary mode skips local-disk assertions)
  let uploadedUrl = "";
  let uploadedPublicId: string | null = null;
  {
    const bytes = Buffer.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137,0,0,0,13,73,68,65,84,120,156,99,248,15,0,0,1,1,0,5,0,250,175,0,0,0,0,73,69,78,68,174,66,96,130]);
    const fd = new FormData();
    fd.append("file", new Blob([bytes], { type: "image/png" }), "ok.png");
    const res = await fetch(`${BASE}/api/admin/uploads`, { method: "POST", headers: auth(admin.cookie), body: fd });
    const data: any = await res.json().catch(() => null);
    assert("valid upload 201", res.status === 201);
    assert("upload returns url string", typeof data?.url === "string" && data.url.length > 0);
    uploadedUrl = data.url;
    uploadedPublicId = typeof data?.publicId === "string" ? data.publicId : null;
    const isLocal = uploadedUrl.startsWith("/uploads/products/");
    const isCloudinary = uploadedUrl.startsWith("https://res.cloudinary.com/");
    assert("upload url is local path or Cloudinary secure_url", isLocal || isCloudinary);
    if (isLocal) {
      const filePath = path.join(process.cwd(), "public", uploadedUrl.replace(/^\//, ""));
      assert("uploaded local file exists", fs.existsSync(filePath));
    } else {
      console.log("INFO cloudinary upload mode detected; skipping local-file assertions (no Cloudinary network mock needed)");
      assert("cloudinary upload returns publicId", typeof uploadedPublicId === "string" && uploadedPublicId.length > 0);
    }
  }
  // gallery add
  let imageId = "";
  {
    const res = await fetch(`${BASE}/api/admin/products/${product.id}/images`, { method: "POST", headers: { ...auth(admin.cookie), "content-type": "application/json" }, body: JSON.stringify({ url: uploadedUrl, publicId: uploadedPublicId, isPrimary: true, sortOrder: 0 }) });
    const data: any = await res.json().catch(() => null);
    assert("gallery add 201", res.status === 201);
    imageId = data?.image?.id;
    assert("gallery image id returned", typeof imageId === "string");
    assert("gallery stores publicId when provided", (uploadedPublicId === null) ? data?.image?.publicId == null : data?.image?.publicId === uploadedPublicId);
  }
  // set primary
  {
    const res = await fetch(`${BASE}/api/admin/products/${product.id}/images/${imageId}`, { method: "PATCH", headers: { ...auth(admin.cookie), "content-type": "application/json" }, body: JSON.stringify({ isPrimary: true }) });
    assert("set primary 200", res.status === 200);
  }
  // delete
  {
    const res = await fetch(`${BASE}/api/admin/products/${product.id}/images/${imageId}`, { method: "DELETE", headers: auth(admin.cookie) });
    const data: any = await res.json().catch(() => null);
    assert("delete image 200", res.status === 200 && data?.success === true);
  }

  // cleanup (local fallback file only; DB record already deleted by API test)
  if (uploadedUrl && uploadedUrl.startsWith("/uploads/products/")) {
    const filePath = path.join(process.cwd(), "public", uploadedUrl.replace(/^\//, ""));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  await prisma.productImage.deleteMany({ where: { url: uploadedUrl || "__none__" } });
  // cleanup test users
  await prisma.user.deleteMany({ where: { email: { in: [adminEmail, custEmail] } } });

  const after = { users: await prisma.user.count(), products: await prisma.product.count(), orders: await prisma.order.count(), orderItems: await prisma.orderItem.count(), images: await prisma.productImage.count() };
  console.log("AFTER", after);
  assert("baseline counts restored", JSON.stringify(before) === JSON.stringify(after));

  console.log("ALL UPLOAD TESTS PASSED");
}

main().catch(async (e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
