import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
function assert(name: string, cond: boolean) { if (!cond) throw new Error(`FAIL: ${name}`); console.log(`PASS ${name}`); }
const password = "TestPass123!";
async function register(name: string, email: string) {
  const res = await fetch(`${BASE}/api/auth/register`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, phone: "0700000000", password }) });
  const data: any = await res.json().catch(() => null); return { res, data };
}
async function login(email: string) {
  const res = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  const cookie = res.headers.get("set-cookie")?.split(";")[0] ?? ""; const data: any = await res.json().catch(()=>null); return {res,cookie,data};
}
function auth(cookie: string) { return { Cookie: cookie, Origin: BASE, "content-type":"application/json" }; }

async function main(){
  const before = { users: await prisma.user.count(), products: await prisma.product.count(), orders: await prisma.order.count(), orderItems: await prisma.orderItem.count(), payments: await prisma.payment.count() };
  console.log("BASELINE", before);
  const runId = Date.now().toString(36);
  const adminEmail=`step8d-admin-${runId}@example.com`;
  const custEmail=`step8d-cust-${runId}@example.com`;
  const regAdmin = await register("Step8D Admin", adminEmail);
  const regCust = await register("Step8D Cust", custEmail);
  if(regAdmin.res.status!==201||regCust.res.status!==201) throw new Error("register failed");
  const adminRole = await prisma.role.findUnique({where:{name:"ADMIN"},select:{id:true}});
  if(!adminRole) throw new Error("no admin role");
  const adminId = regAdmin.data?.user?.id ?? regAdmin.data?.id;
  await prisma.user.update({where:{id:adminId}, data:{roleId:adminRole.id}});
  const admin = await login(adminEmail); const cust = await login(custEmail);
  if(admin.res.status!==200||cust.res.status!==200) throw new Error("login failed");

  const variant = await prisma.productVariant.findFirst({ where: { isActive:true, stock: { gte: 5 }, product: { isActive:true } }, select:{id:true, price:true, stock:true} });
  if(!variant) throw new Error("no variant");

  // MTN MoMo order with transaction ID -> PENDING_VERIFICATION
  const orderRes = await fetch(`${BASE}/api/orders`, { method:"POST", headers:{ "content-type":"application/json", Cookie: cust.cookie }, body: JSON.stringify({ customerName:"Pay Test", phone:"0700000001", address:"Kampala", paymentMethod:"MTN_MOMO", transactionId:`TX-${runId}-1`, items:[{variantId: variant.id, quantity:1}] }) });
  const orderData:any = await orderRes.json().catch(()=>null);
  assert("mobile money order created 201", orderRes.status===201);
  assert("paymentStatus pending verification", orderData?.paymentStatus === "PENDING_VERIFICATION");
  assert("paymentMethod saved", orderData?.paymentMethod === "MTN_MOMO");

  // duplicate transactionId rejected
  const dup = await fetch(`${BASE}/api/orders`, { method:"POST", headers:{ "content-type":"application/json", Cookie: cust.cookie }, body: JSON.stringify({ customerName:"Pay Test", phone:"0700000001", address:"Kampala", paymentMethod:"MTN_MOMO", transactionId:`TX-${runId}-1`, items:[{variantId: variant.id, quantity:1}] }) });
  const dupData:any = await dup.json().catch(()=>null);
  console.log("DUP STATUS", dup.status, dupData);
  assert("duplicate transactionId rejected 409/400", dup.status === 409 || dup.status === 400);

  // wrong permission (customer cannot verify)
  const badVerify = await fetch(`${BASE}/api/admin/orders/${orderData.orderId}/payment`, { method:"PATCH", headers: auth(cust.cookie), body: JSON.stringify({ action:"verify" }) });
  assert("customer cannot verify 403", badVerify.status === 403);

  // admin verify -> PAID
  const verify = await fetch(`${BASE}/api/admin/orders/${orderData.orderId}/payment`, { method:"PATCH", headers: auth(admin.cookie), body: JSON.stringify({ action:"verify" }) });
  const verifyData:any = await verify.json().catch(()=>null);
  assert("admin verify 200", verify.status === 200);
  assert("order now PAID", verifyData?.order?.paymentStatus === "PAID");

  // payment record created
  const pay = await prisma.payment.findFirst({ where: { orderId: orderData.orderId } });
  assert("payment record exists", !!pay);
  assert("payment record PAID", pay?.status === "PAID");

  // admin reject flow on another order
  const orderRes2 = await fetch(`${BASE}/api/orders`, { method:"POST", headers:{ "content-type":"application/json", Cookie: cust.cookie }, body: JSON.stringify({ customerName:"Pay Test 2", phone:"0700000001", address:"Kampala", paymentMethod:"AIRTEL_MONEY", transactionId:`TX-${runId}-2`, items:[{variantId: variant.id, quantity:1}] }) });
  const orderData2:any = await orderRes2.json().catch(()=>null);
  assert("second order created", orderRes2.status===201);
  const reject = await fetch(`${BASE}/api/admin/orders/${orderData2.orderId}/payment`, { method:"PATCH", headers: auth(admin.cookie), body: JSON.stringify({ action:"reject" }) });
  const rejectData:any = await reject.json().catch(()=>null);
  assert("reject 200", reject.status===200);
  assert("order FAILED", rejectData?.order?.paymentStatus === "FAILED");

  // cleanup
  await prisma.payment.deleteMany({ where: { orderId: { in: [orderData.orderId, orderData2.orderId] } } });
  await prisma.orderItem.deleteMany({ where: { orderId: { in: [orderData.orderId, orderData2.orderId] } } });
  await prisma.order.deleteMany({ where: { id: { in: [orderData.orderId, orderData2.orderId] } } });
  await prisma.user.deleteMany({ where: { email: { in: [adminEmail, custEmail] } } });
  // restore stock (two qty-1 orders)
  await prisma.productVariant.update({ where: { id: variant.id }, data: { stock: { increment: 2 } } }).catch(()=>{});

  const after = { users: await prisma.user.count(), products: await prisma.product.count(), orders: await prisma.order.count(), orderItems: await prisma.orderItem.count(), payments: await prisma.payment.count() };
  console.log("AFTER", after);
  assert("baseline counts restored", JSON.stringify(before) === JSON.stringify(after));
  console.log("ALL PAYMENT TESTS PASSED");
}
main().catch(async (e)=>{ console.error(e); process.exit(1); }).finally(async ()=>{ await prisma.$disconnect(); });
