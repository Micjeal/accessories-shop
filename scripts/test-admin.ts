import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3100";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const runId = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
const marker = `Step6 Test ${runId}`;
const testPassword = "TestPass123!";
const emailPrefix = `step6-`;


function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

function pass(name: string, detail?: string) {
  console.log(`PASS ${name}${detail ? ` — ${detail}` : ""}`);
}

const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
function formatUGX(amount: number): string {
  return `UGX ${numberFormatter.format(Math.round(amount))}`;
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

const MARKER_SLUG = slugify(marker);

type TempUser = { id: string; email: string; name: string; roleName: string; roleId: string };

const tempUsers: TempUser[] = [];
const tempUserIds: string[] = [];
const tempUserEmails: string[] = [];
const createdProductIds: string[] = [];
const createdOrderIds: string[] = [];

let sharedPasswordHash = "";
let seedSuperAdminId: string | null = null;
let seedSuperAdminOriginalActive: boolean | null = null;

let baseline = {
  roles: 0,
  permissions: 0,
  rolePermissions: 0,
  users: 0,
  categories: 0,
  products: 0,
  variants: 0,
  orders: 0,
  orderItems: 0,
  payments: 0,
};

let roleIds: Record<string, string> = {};
let categoryIds: Record<string, string> = {};

type ApiResult = { res: Response; status: number; data: any };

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
    } catch {
      // not ready yet
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Dev server at ${BASE} did not become ready in time`);
}

async function api(
  path: string,
  options: { method?: string; cookie?: string; body?: unknown } = {},
): Promise<ApiResult> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {};
  if (options.cookie) headers.Cookie = `session=${options.cookie}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    redirect: "manual",
  });
  const data = await res.json().catch(() => null);
  return { res, status: res.status, data };
}

async function getHtml(path: string, cookie?: string): Promise<{ status: number; html: string; location: string }> {
  const res = await fetch(`${BASE}${path}`, {
    headers: cookie ? { Cookie: `session=${cookie}` } : {},
    redirect: "manual",
  });
  const html = await res.text();
  return { status: res.status, html, location: res.headers.get("location") ?? "" };
}

function expectStatus(
  label: string,
  result: ApiResult,
  expected: number,
  options: { includes?: string; excludes?: string[] } = {},
): any {
  assert(
    result.status === expected,
    `${label}: expected ${expected}, got ${result.status} ${JSON.stringify(result.data)}`,
  );
  const message = typeof result.data?.error === "string" ? result.data.error : "";
  if (options.includes) {
    assert(
      message.includes(options.includes),
      `${label}: expected error to include ${JSON.stringify(options.includes)}, got ${JSON.stringify(message)}`,
    );
  }
  for (const forbidden of options.excludes ?? []) {
    assert(!JSON.stringify(result.data).includes(forbidden), `${label}: response must not contain ${forbidden}`);
  }
  pass(label, `-> ${result.status}${message ? ` "${message}"` : ""}`);
  return result.data;
}

async function createTempUser(roleName: string, displayName: string): Promise<TempUser> {
  const roleId = roleIds[roleName];
  assert(roleId, `role ${roleName} should exist`);
  const email = `${emailPrefix}${roleName.toLowerCase()}-${runId}@example.com`;
  const name = `${marker} ${displayName}`;
  const passwordHash = sharedPasswordHash || (sharedPasswordHash = await bcrypt.hash(testPassword, 10));
  const user = await prisma.user.create({
    data: {
      name,
      email,
      phone: "+256700000000",
      passwordHash,
      roleId,
      isActive: true,
    },
    select: { id: true, email: true, name: true, role: { select: { id: true, name: true } } },
  });
  tempUserIds.push(user.id);
  tempUserEmails.push(email);
  const temp: TempUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    roleName: user.role.name,
    roleId: user.role.id,
  };
  tempUsers.push(temp);
  return temp;
}

async function login(email: string): Promise<string> {
  const { status, data, res } = await api("/api/auth/login", {
    method: "POST",
    body: { email, password: testPassword },
  });
  assert(status === 200, `login ${email} expected 200, got ${status}: ${JSON.stringify(data)}`);
  const cookie = getSessionCookie(res);
  assert(cookie, `login ${email} should set a session cookie`);
  return cookie;
}

async function cleanup() {
  if (seedSuperAdminId && seedSuperAdminOriginalActive !== null) {
    await prisma.user.update({
      where: { id: seedSuperAdminId },
      data: { isActive: seedSuperAdminOriginalActive },
    });
  }

  const orderWhere = {
    OR: [
      { customerName: { contains: marker } },
      ...(createdOrderIds.length > 0 ? [{ id: { in: createdOrderIds } }] : []),
      ...(tempUserIds.length > 0 ? [{ userId: { in: tempUserIds } }] : []),
    ],
  };
  const deletedOrders = await prisma.order.deleteMany({ where: orderWhere });

  const productWhere = {
    OR: [
      { id: { in: createdProductIds } },
      { name: { contains: marker } },
      { slug: { contains: MARKER_SLUG } },
    ],
  };
  const deletedProducts = await prisma.product.deleteMany({ where: productWhere });

  const userWhere = {
    OR: [
      { id: { in: tempUserIds } },
      { email: { in: tempUserEmails } },
      { email: { startsWith: emailPrefix } },
      { name: { contains: marker } },
    ],
  };
  const deletedUsers = await prisma.user.deleteMany({ where: userWhere });

  const leftoverOrders = await prisma.order.count({ where: orderWhere });
  const leftoverProducts = await prisma.product.count({ where: productWhere });
  const leftoverUsers = await prisma.user.count({ where: userWhere });

  const counts = {
    roles: await prisma.role.count(),
    permissions: await prisma.permission.count(),
    rolePermissions: await prisma.rolePermission.count(),
    users: await prisma.user.count(),
    categories: await prisma.category.count(),
    products: await prisma.product.count(),
    variants: await prisma.productVariant.count(),
    orders: await prisma.order.count(),
    orderItems: await prisma.orderItem.count(),
    payments: await prisma.payment.count(),
  };

  console.log(
    `CLEANUP removedOrders=${deletedOrders.count} removedProducts=${deletedProducts.count} removedUsers=${deletedUsers.count} leftoverOrders=${leftoverOrders} leftoverProducts=${leftoverProducts} leftoverUsers=${leftoverUsers}`,
  );
  console.log(
    `FINAL COUNTS roles=${counts.roles} permissions=${counts.permissions} rolePermissions=${counts.rolePermissions} users=${counts.users} categories=${counts.categories} products=${counts.products} productVariants=${counts.variants} orders=${counts.orders} orderItems=${counts.orderItems} payments=${counts.payments}`,
  );

  assert(leftoverOrders === 0, "all test orders should be deleted");
  assert(leftoverProducts === 0, "all test products should be deleted");
  assert(leftoverUsers === 0, "all test users should be deleted");
  for (const key of Object.keys(baseline) as (keyof typeof baseline)[]) {
    assert(counts[key] === baseline[key], `${key} count should match baseline (${baseline[key]}), got ${counts[key]}`);
  }
  console.log("CLEANUP VERIFIED: baseline counts restored");
}

async function main() {
  await waitForServer();

  baseline = {
    roles: await prisma.role.count(),
    permissions: await prisma.permission.count(),
    rolePermissions: await prisma.rolePermission.count(),
    users: await prisma.user.count(),
    categories: await prisma.category.count(),
    products: await prisma.product.count(),
    variants: await prisma.productVariant.count(),
    orders: await prisma.order.count(),
    orderItems: await prisma.orderItem.count(),
    payments: await prisma.payment.count(),
  };
  console.log(
    `BASELINE roles=${baseline.roles} permissions=${baseline.permissions} rolePermissions=${baseline.rolePermissions} users=${baseline.users} categories=${baseline.categories} products=${baseline.products} productVariants=${baseline.variants} orders=${baseline.orders} orderItems=${baseline.orderItems} payments=${baseline.payments}`,
  );

  const roles = await prisma.role.findMany({ select: { id: true, name: true } });
  roleIds = Object.fromEntries(roles.map((role) => [role.name, role.id]));
  const categories = await prisma.category.findMany({ select: { id: true, slug: true } });
  categoryIds = Object.fromEntries(categories.map((category) => [category.slug, category.id]));
  assert(roleIds.SUPER_ADMIN && roleIds.ADMIN && roleIds.MANAGER && roleIds.STAFF && roleIds.CUSTOMER, "all 5 roles exist");

  const seedSuperAdmin = await prisma.user.findFirst({
    where: { role: { name: "SUPER_ADMIN" } },
    select: { id: true, isActive: true },
  });
  assert(seedSuperAdmin, "seed SUPER_ADMIN should exist");
  seedSuperAdminId = seedSuperAdmin.id;
  seedSuperAdminOriginalActive = seedSuperAdmin.isActive;

  // --- temp users for every role + login cookies ---
  const superUser = await createTempUser("SUPER_ADMIN", "Super Admin");
  const adminUser = await createTempUser("ADMIN", "Admin");
  const managerUser = await createTempUser("MANAGER", "Manager");
  const staffUser = await createTempUser("STAFF", "Staff");
  const customerUser = await createTempUser("CUSTOMER", "Customer");

  const superCookie = await login(superUser.email);
  const adminCookie = await login(adminUser.email);
  const managerCookie = await login(managerUser.email);
  const staffCookie = await login(staffUser.email);
  const customerCookie = await login(customerUser.email);
  pass("Setup", "temp users created for all 5 roles and logged in via /api/auth/login");

  // =========================================================================
  // Logged-out requests: every admin API must return 401
  // =========================================================================
  expectStatus("Logged out POST /api/admin/products", await api("/api/admin/products", { method: "POST", body: {} }), 401);
  expectStatus(
    "Logged out PATCH /api/admin/products/[id]",
    await api("/api/admin/products/missing-id", { method: "PATCH", body: { price: 1000 } }),
    401,
  );
  expectStatus(
    "Logged out DELETE /api/admin/products/[id]",
    await api("/api/admin/products/missing-id", { method: "DELETE" }),
    401,
  );
  expectStatus(
    "Logged out PATCH /api/admin/orders/[id]",
    await api("/api/admin/orders/missing-id", { method: "PATCH", body: { status: "CONFIRMED" } }),
    401,
  );
  expectStatus(
    "Logged out DELETE /api/admin/orders/[id]",
    await api("/api/admin/orders/missing-id", { method: "DELETE" }),
    401,
  );
  expectStatus(
    "Logged out PATCH /api/admin/users/[id]",
    await api("/api/admin/users/missing-id", { method: "PATCH", body: { role: "ADMIN" } }),
    401,
  );

  {
    const res = await getHtml("/admin");
    assert([302, 303, 307, 308].includes(res.status), `logged-out /admin should redirect, got ${res.status}`);
    assert(
      res.location.includes("/login?next=/admin") || decodeURIComponent(res.location).includes("/login?next=/admin"),
      `logged-out /admin redirect should target login, got ${res.location}`,
    );
    pass("Logged out GET /admin", `-> ${res.status} ${res.location}`);
  }

  // =========================================================================
  // CUSTOMER: pages show 403 UI, every admin mutation API returns 403
  // =========================================================================
  for (const path of ["/admin", "/admin/products", "/admin/orders", "/admin/users"]) {
    const page = await getHtml(path, customerCookie);
    assert(page.status === 200, `CUSTOMER GET ${path} expected 200 with 403 panel, got ${page.status}`);
    assert(page.html.includes("Error 403"), `CUSTOMER GET ${path} should show 403 UI`);
    assert(!page.html.includes('href="/admin/products"'), `CUSTOMER GET ${path} must not show admin nav`);
    pass(`CUSTOMER GET ${path}`, "-> 403 panel rendered");
  }

  expectStatus(
    "CUSTOMER POST /api/admin/products",
    await api("/api/admin/products", { method: "POST", cookie: customerCookie, body: {} }),
    403,
  );
  expectStatus(
    "CUSTOMER PATCH /api/admin/products/[id]",
    await api("/api/admin/products/missing-id", { method: "PATCH", cookie: customerCookie, body: { price: 1000 } }),
    403,
  );
  expectStatus(
    "CUSTOMER DELETE /api/admin/products/[id]",
    await api("/api/admin/products/missing-id", { method: "DELETE", cookie: customerCookie }),
    403,
  );
  expectStatus(
    "CUSTOMER PATCH /api/admin/orders/[id]",
    await api("/api/admin/orders/missing-id", { method: "PATCH", cookie: customerCookie, body: { status: "CANCELLED" } }),
    403,
  );
  expectStatus(
    "CUSTOMER DELETE /api/admin/orders/[id]",
    await api("/api/admin/orders/missing-id", { method: "DELETE", cookie: customerCookie }),
    403,
  );
  expectStatus(
    "CUSTOMER PATCH /api/admin/users/[id]",
    await api("/api/admin/users/missing-id", { method: "PATCH", cookie: customerCookie, body: { role: "ADMIN" } }),
    403,
  );

  // =========================================================================
  // STAFF: read-only catalogue, order status updates, no users, no product edits
  // =========================================================================
  {
    const dash = await getHtml("/admin", staffCookie);
    assert(dash.status === 200, `STAFF /admin expected 200, got ${dash.status}`);
    assert(dash.html.includes('href="/admin/products"'), "STAFF nav should include Products");
    assert(dash.html.includes('href="/admin/orders"'), "STAFF nav should include Orders");
    assert(!dash.html.includes('href="/admin/users"'), "STAFF nav must not include Users");
    pass("STAFF GET /admin", "-> 200 with Dashboard/Products/Orders nav, no Users link");

    const products = await getHtml("/admin/products", staffCookie);
    assert(products.status === 200 && products.html.includes("Products"), "STAFF /admin/products should render");
    assert(!products.html.includes("/admin/products/new"), "STAFF must not see New product link");
    pass("STAFF GET /admin/products", "-> 200 without create link");

    const orders = await getHtml("/admin/orders", staffCookie);
    assert(orders.status === 200 && orders.html.includes("Orders"), "STAFF /admin/orders should render");
    pass("STAFF GET /admin/orders", "-> 200");

    const users = await getHtml("/admin/users", staffCookie);
    assert(users.status === 200 && users.html.includes("Error 403"), "STAFF /admin/users should show 403 panel");
    assert(users.html.includes("user:view"), "STAFF /admin/users 403 should mention user:view");
    pass("STAFF GET /admin/users", "-> 403 panel (missing user:view)");
  }

  expectStatus(
    "STAFF POST /api/admin/products",
    await api("/api/admin/products", { method: "POST", cookie: staffCookie, body: {} }),
    403,
  );
  expectStatus(
    "STAFF PATCH /api/admin/products/[id]",
    await api("/api/admin/products/missing-id", { method: "PATCH", cookie: staffCookie, body: { price: 2000 } }),
    403,
  );
  expectStatus(
    "STAFF DELETE /api/admin/products/[id]",
    await api("/api/admin/products/missing-id", { method: "DELETE", cookie: staffCookie }),
    403,
  );
  expectStatus(
    "STAFF PATCH /api/admin/users/[id]",
    await api("/api/admin/users/missing-id", { method: "PATCH", cookie: staffCookie, body: { role: "STAFF" } }),
    403,
  );

  // =========================================================================
  // MANAGER: catalogue create/update, no delete, no users
  // =========================================================================
  {
    const dash = await getHtml("/admin", managerCookie);
    assert(dash.status === 200, "MANAGER /admin should render");
    assert(dash.html.includes('href="/admin/products"') && dash.html.includes('href="/admin/orders"'), "MANAGER nav should include Products and Orders");
    assert(!dash.html.includes('href="/admin/users"'), "MANAGER nav must not include Users");
    pass("MANAGER GET /admin", "-> 200, nav includes Dashboard/Products/Orders, no Users");

    const usersPage = await getHtml("/admin/users", managerCookie);
    assert(usersPage.status === 200 && usersPage.html.includes("Error 403"), "MANAGER /admin/users should show 403 panel");
    assert(usersPage.html.includes("user:view"), "MANAGER /admin/users 403 should mention user:view");
    pass("MANAGER GET /admin/users", "-> 403 panel");
  }
  expectStatus(
    "MANAGER PATCH /api/admin/users/[id]",
    await api("/api/admin/users/missing-id", { method: "PATCH", cookie: managerCookie, body: { role: "ADMIN" } }),
    403,
  );

  assert(categoryIds.watches && categoryIds.bags, "seed categories watches and bags should exist");

  const productAName = `${marker} Alpha Watch`;
  const productAPayload = {
    name: productAName,
    categoryId: categoryIds.watches,
    description: `${marker} alpha description`,
    price: 25000,
    compareAtPrice: 32000,
    imageUrl: "https://placehold.co/600x600?text=Alpha",
    attributes: { material: "Test leather", warrantyYears: 1 },
    isActive: true,
    isFeatured: false,
    variants: [
      { color: "Black", size: "M", price: 25000, stock: 10, sku: "", isActive: true },
      { color: "Brown", size: "L", price: 27000, stock: 4, sku: `EXPLICIT-${runId}-1`, isActive: true },
    ],
  };

  const createA = expectStatus(
    "MANAGER POST /api/admin/products (valid, auto slug + SKUs)",
    await api("/api/admin/products", { method: "POST", cookie: managerCookie, body: productAPayload }),
    201,
  );
  const productA = createA.product;
  assert(productA && typeof productA.id === "string", "create product should return product with id");
  createdProductIds.push(productA.id);
  const slugA = productA.slug as string;
  assert(slugA === slugify(productAName), `auto slug should be ${slugify(productAName)}, got ${slugA}`);
  assert(productA.variants.length === 2, "product A should have 2 variants");
  const aV1 = productA.variants.find((v: any) => v.color === "Black" && v.size === "M");
  const aV2 = productA.variants.find((v: any) => v.color === "Brown" && v.size === "L");
  assert(aV1 && aV2, "product A variants should exist");
  assert(typeof aV1.sku === "string" && aV1.sku.length > 0, "blank SKU should be auto-generated");
  assert(aV2.sku === `EXPLICIT-${runId}-1`, "explicit SKU should be kept verbatim");
  assert(aV1.sku !== aV2.sku, "generated SKU must differ from explicit SKU");
  assert(productA.attributes?.material === "Test leather", "attributes should persist");
  const aDb = await prisma.product.findUnique({ where: { id: productA.id }, include: { variants: true } });
  assert(aDb?.slug === slugA && aDb.variants.length === 2, "DB should contain created product and variants");
  pass("Verify product A in DB", `slug=${slugA} skus=${productA.variants.map((v: any) => v.sku).join(",")}`);

  const duplicateName = `${productAName}`;
  const createDup = expectStatus(
    "MANAGER POST /api/admin/products (duplicate name -> unique slug)",
    await api("/api/admin/products", {
      method: "POST",
      cookie: managerCookie,
      body: {
        ...productAPayload,
        name: duplicateName,
        variants: [{ color: "Navy", size: "S", price: 25000, stock: 1, sku: "", isActive: true }],
      },
    }),
    201,
  );
  createdProductIds.push(createDup.product.id);
  assert(createDup.product.slug === `${slugA}-2`, `duplicate name slug should be ${slugA}-2, got ${createDup.product.slug}`);
  pass("Verify unique slug suffix", `second slug=${createDup.product.slug}`);

  // --- Product validation errors (nothing should be created) ---
  const { variants: _variants, ...withoutVariants } = productAPayload;
  expectStatus(
    "POST product without variants",
    await api("/api/admin/products", { method: "POST", cookie: managerCookie, body: withoutVariants }),
    400,
    { includes: "At least one variant" },
  );
  expectStatus(
    "POST product with empty variants",
    await api("/api/admin/products", { method: "POST", cookie: managerCookie, body: { ...productAPayload, variants: [] } }),
    400,
    { includes: "At least one variant" },
  );
  expectStatus(
    "POST product negative base price",
    await api("/api/admin/products", { method: "POST", cookie: managerCookie, body: { ...productAPayload, price: -100 } }),
    400,
    { includes: "Base price" },
  );
  expectStatus(
    "POST product fractional stock",
    await api("/api/admin/products", {
      method: "POST",
      cookie: managerCookie,
      body: { ...productAPayload, variants: [{ color: "Red", size: "S", price: 1000, stock: 1.5, sku: "", isActive: true }] },
    }),
    400,
    { includes: "stock" },
  );
  expectStatus(
    "POST product duplicate color+size",
    await api("/api/admin/products", {
      method: "POST",
      cookie: managerCookie,
      body: {
        ...productAPayload,
        variants: [
          { color: "Black", size: "M", price: 1000, stock: 1, sku: "", isActive: true },
          { color: "black", size: "m", price: 2000, stock: 2, sku: "", isActive: true },
        ],
      },
    }),
    400,
    { includes: "Duplicate variant" },
  );
  expectStatus(
    "POST product invalid category",
    await api("/api/admin/products", { method: "POST", cookie: managerCookie, body: { ...productAPayload, categoryId: "no-such-category" } }),
    400,
    { includes: "category" },
  );
  expectStatus(
    "POST product duplicate explicit slug",
    await api("/api/admin/products", { method: "POST", cookie: managerCookie, body: { ...productAPayload, slug: slugA } }),
    409,
    { includes: "already exists" },
  );
  expectStatus(
    "POST product duplicate SKU inside payload",
    await api("/api/admin/products", {
      method: "POST",
      cookie: managerCookie,
      body: {
        ...productAPayload,
        variants: [
          { color: "Red", size: "S", price: 1000, stock: 1, sku: `DUP-${runId}`, isActive: true },
          { color: "Blue", size: "S", price: 1000, stock: 1, sku: `DUP-${runId}`, isActive: true },
        ],
      },
    }),
    400,
    { includes: "more than once" },
  );
  expectStatus(
    "POST product SKU already used by another product",
    await api("/api/admin/products", {
      method: "POST",
      cookie: managerCookie,
      body: {
        ...productAPayload,
        variants: [{ color: "Red", size: "S", price: 1000, stock: 1, sku: `EXPLICIT-${runId}-1`, isActive: true }],
      },
    }),
    409,
    { includes: "already in use" },
  );

  // --- Shop pages reflect the newly created active product ---
  {
    const productPage = await getHtml(`/product/${slugA}`);
    assert(productPage.status === 200, `shop product page should be 200, got ${productPage.status}`);
    assert(productPage.html.includes(productAName), "shop product page should show created product name");
    assert(productPage.html.includes(`${marker} alpha description`), "shop product page should show description");
    assert(productPage.html.includes("Test leather"), "shop product page should show attributes");

    const categoryPage = await getHtml("/category/watches");
    assert(categoryPage.status === 200 && categoryPage.html.includes(productAName), "category page should list new product");

    const homePage = await getHtml("/");
    assert(homePage.status === 200 && homePage.html.includes(productAName), "home page should list new product");
    pass("Shop pages reflect created product", `product=${slugA}, category=watches, home`);
  }

  // --- MANAGER edits product A: scalar fields, slug, variants (update + add) ---
  const productAUpdatedName = `${marker} Alpha Watch Edited`;
  const slugAUpdated = slugify(productAUpdatedName);
  const createV3 = { color: "Olive", size: "M", price: 26000, stock: 3, sku: "", isActive: true };
  const patchAResult = await api(`/api/admin/products/${productA.id}`, {
    method: "PATCH",
    cookie: managerCookie,
    body: {
      name: productAUpdatedName,
      slug: slugAUpdated,
      price: 26000,
      compareAtPrice: 33000,
      description: `${marker} edited description`,
      imageUrl: productA.imageUrl,
      attributes: { material: "Full grain leather", warrantyYears: 2 },
      isActive: true,
      isFeatured: false,
      variants: [
        { id: aV1.id, color: "Black", size: "M", price: 24000, stock: 8, sku: aV1.sku, isActive: true },
        { id: aV2.id, color: "Brown", size: "L", price: 27000, stock: 4, sku: aV2.sku, isActive: true },
        createV3,
      ],
    },
  });
  const editData = expectStatus("MANAGER PATCH /api/admin/products/[id] (edit fields + variants)", patchAResult, 200);
  const productAEdited = editData.product;
  assert(productAEdited.name === productAUpdatedName && productAEdited.slug === slugAUpdated, "name and slug should update");
  assert(productAEdited.price === 26000 && productAEdited.compareAtPrice === 33000, "prices should update");
  assert(productAEdited.description === `${marker} edited description`, "description should update");
  assert(productAEdited.attributes?.material === "Full grain leather" && productAEdited.attributes?.warrantyYears === 2, "attributes should update");
  assert(productAEdited.variants.length === 3, "product A should now have 3 variants");
  const aV1Edited = productAEdited.variants.find((v: any) => v.id === aV1.id);
  const aV2Edited = productAEdited.variants.find((v: any) => v.id === aV2.id);
  const aV3 = productAEdited.variants.find((v: any) => v.color === "Olive" && v.size === "M");
  assert(aV1Edited?.price === 24000 && aV1Edited?.stock === 8 && aV1Edited?.sku === aV1.sku, "existing variant 1 should update while keeping SKU");
  assert(aV2Edited?.price === 27000 && aV2Edited?.stock === 4 && aV2Edited?.sku === aV2.sku, "existing variant 2 should stay intact");
  assert(aV3 && typeof aV3.sku === "string" && aV3.sku.length > 0, "new variant should get auto SKU");
  assert(!productAEdited.variants.some((v: any) => v.id === aV3.id && v.sku === aV1.sku), "new SKU should be unique");
  pass("Verify edited product A", `slug=${slugAUpdated} variants=${productAEdited.variants.length}`);

  const patchDb = await prisma.product.findUnique({ where: { id: productA.id }, include: { variants: true } });
  assert(patchDb?.slug === slugAUpdated && patchDb.variants.length === 3, "DB should reflect edited product A");

  // --- Product PATCH validation errors ---
  expectStatus(
    "PATCH product negative price",
    await api(`/api/admin/products/${productA.id}`, { method: "PATCH", cookie: managerCookie, body: { price: -5 } }),
    400,
    { includes: "Base price" },
  );
  expectStatus(
    "PATCH product duplicate variant combo rolls back",
    await api(`/api/admin/products/${productA.id}`, {
      method: "PATCH",
      cookie: managerCookie,
      body: {
        variants: [
          { id: aV1.id, color: "Black", size: "M", price: 24000, stock: 8, sku: aV1.sku, isActive: true },
          { color: "black", size: "m", price: 26000, stock: 3, sku: "", isActive: true },
        ],
      },
    }),
    400,
    { includes: "Duplicate variant" },
  );
  {
    const unchanged = await prisma.product.findUnique({ where: { id: productA.id }, include: { variants: true } });
    assert(unchanged?.variants.length === 3, "failed duplicate-variant PATCH must not delete existing variants");
    assert(unchanged.price === 26000, "failed PATCH must not change price");
    pass("Verify failed PATCH rolled back", "variants still 3, price still 26000");
  }
  expectStatus(
    "PATCH product unknown variant id",
    await api(`/api/admin/products/${productA.id}`, {
      method: "PATCH",
      cookie: managerCookie,
      body: { variants: [{ id: "unknown-variant-id", color: "Pink", size: "S", price: 1000, stock: 1, sku: "", isActive: true }] },
    }),
    400,
    { includes: "do not belong" },
  );
  expectStatus(
    "PATCH product empty body",
    await api(`/api/admin/products/${productA.id}`, { method: "PATCH", cookie: managerCookie, body: {} }),
    400,
    { includes: "No product fields" },
  );
  expectStatus(
    "PATCH missing product",
    await api("/api/admin/products/no-such-product", { method: "PATCH", cookie: managerCookie, body: { price: 1000 } }),
    404,
    { includes: "not found" },
  );

  // --- Shop pages reflect the edit (new slug, old slug gone) ---
  {
    const newPage = await getHtml(`/product/${slugAUpdated}`);
    assert(newPage.status === 200, `edited product page should be 200, got ${newPage.status}`);
    assert(newPage.html.includes(productAUpdatedName), "edited product page should show new name");
    assert(newPage.html.includes(`${marker} edited description`), "edited product page should show new description");
    assert(newPage.html.includes("Full grain leather"), "edited product page should show updated attributes");

    const oldPage = await getHtml(`/product/${slugA}`);
    assert(oldPage.status === 404, `old slug should return 404, got ${oldPage.status}`);

    const categoryPage = await getHtml("/category/watches");
    assert(categoryPage.status === 200 && categoryPage.html.includes(productAUpdatedName), "category page should show edited product");
    pass("Shop pages reflect edited product", `new=${slugAUpdated}, old=${slugA} -> 404`);
  }

  // --- Manager UI: new/edit links, search and category filters ---
  {
    const newPage = await getHtml("/admin/products/new", managerCookie);
    assert(newPage.status === 200 && newPage.html.includes("New product"), "MANAGER should open New product page");
    pass("MANAGER GET /admin/products/new", "-> 200");

    const editPage = await getHtml(`/admin/products/${productA.id}/edit`, managerCookie);
    assert(editPage.status === 200 && editPage.html.includes(productAUpdatedName), "MANAGER should open Edit product page prefilled");
    assert(editPage.html.includes("Delete product") === false, "MANAGER must not see Delete product button");
    pass("MANAGER GET /admin/products/[id]/edit", "-> 200 without delete button");

    const listPage = await getHtml("/admin/products", managerCookie);
    assert(listPage.status === 200, "MANAGER products list should render");
    assert(listPage.html.includes('href="/admin/products/new"'), "MANAGER products list should have New product link");
    assert(listPage.html.includes(`href="/admin/products/${productA.id}/edit"`), "MANAGER products list should have Edit link");
    assert(listPage.html.includes(formatUGX(26000)), "products list should show UGX price");
    assert(listPage.html.includes("Active"), "products list should show Active status");
    pass("MANAGER GET /admin/products", "-> 200 with create/edit links and price");

    const searchPage = await getHtml(`/admin/products?q=${encodeURIComponent("Alpha Watch Edited")}`, managerCookie);
    assert(searchPage.status === 200 && searchPage.html.includes(productAUpdatedName), "name search should include product A");
    assert(!searchPage.html.includes("Bravo Backpack"), "name search should exclude non-matching products");
    pass("Admin products search by name", "filters to product A");

    const filterPage = await getHtml(`/admin/products?category=${categoryIds.watches}`, managerCookie);
    assert(filterPage.status === 200 && filterPage.html.includes(productAUpdatedName), "category filter should include watches product A");
    pass("Admin products filter by category", "watches includes product A");
  }

  // --- Create products B (hard delete) and C (soft delete via order history) ---
  const productBName = `${marker} Bravo Backpack`;
  const createB = expectStatus(
    "MANAGER POST product B",
    await api("/api/admin/products", {
      method: "POST",
      cookie: managerCookie,
      body: {
        name: productBName,
        categoryId: categoryIds.bags,
        description: `${marker} bravo description`,
        price: 15000,
        imageUrl: "https://placehold.co/600x600?text=Bravo",
        attributes: { material: "Canvas" },
        isActive: true,
        isFeatured: false,
        variants: [{ color: "Navy", size: "S", price: 15000, stock: 2, sku: "", isActive: true }],
      },
    }),
    201,
  );
  const productB = createB.product;
  createdProductIds.push(productB.id);
  const slugB = productB.slug as string;

  const productCName = `${marker} Charlie Pouch`;
  const createC = expectStatus(
    "MANAGER POST product C",
    await api("/api/admin/products", {
      method: "POST",
      cookie: managerCookie,
      body: {
        name: productCName,
        categoryId: categoryIds.watches,
        description: `${marker} charlie description`,
        price: 30000,
        imageUrl: "https://placehold.co/600x600?text=Charlie",
        attributes: { material: "Nylon" },
        isActive: true,
        isFeatured: false,
        variants: [{ color: "Tan", size: "One Size", price: 30000, stock: 5, sku: "", isActive: true }],
      },
    }),
    201,
  );
  const productC = createC.product;
  createdProductIds.push(productC.id);
  const slugC = productC.slug as string;
  const cVariant = productC.variants[0];
  assert(cVariant && cVariant.id, "product C variant should exist");

  // Category filter check for bags now that B exists.
  {
    const bagFilter = await getHtml(`/admin/products?category=${categoryIds.bags}`, managerCookie);
    assert(bagFilter.status === 200 && bagFilter.html.includes(productBName), "bags category filter includes product B");
    assert(!bagFilter.html.includes(productAUpdatedName), "bags category filter excludes watches product A");
    pass("Admin products filter by category (bags)", "includes B, excludes A");
  }

  // Manager cannot delete product B (no product:delete).
  expectStatus(
    "MANAGER DELETE /api/admin/products/[id]",
    await api(`/api/admin/products/${productB.id}`, { method: "DELETE", cookie: managerCookie }),
    403,
    { includes: "product:delete" },
  );
  {
    const stillThere = await prisma.product.findUnique({ where: { id: productB.id }, select: { id: true } });
    assert(stillThere, "product B must still exist after manager delete attempt");
    pass("Verify product B not deleted by MANAGER", productB.id);
  }

  // =========================================================================
  // ADMIN: product delete (hard vs soft), users view/update, no role:manage
  // =========================================================================
  {
    const dash = await getHtml("/admin", adminCookie);
    assert(dash.status === 200, "ADMIN /admin should render");
    assert(dash.html.includes('href="/admin/products"') && dash.html.includes('href="/admin/orders"') && dash.html.includes('href="/admin/users"'), "ADMIN nav should include all admin sections");
    pass("ADMIN GET /admin", "-> 200, nav includes Dashboard/Products/Orders/Users");

    const editPage = await getHtml(`/admin/products/${productA.id}/edit`, adminCookie);
    assert(editPage.status === 200 && editPage.html.includes(productAUpdatedName), "ADMIN should open edit page");
    assert(editPage.html.includes("Delete product"), "ADMIN edit page should show Delete product button");
    pass("ADMIN GET /admin/products/[id]/edit", "-> 200 with Delete product button");
  }

  // --- Hard delete product B (no order history) ---
  const deleteBData = expectStatus(
    "ADMIN DELETE product B (no order history -> hard delete)",
    await api(`/api/admin/products/${productB.id}`, { method: "DELETE", cookie: adminCookie }),
    200,
  );
  assert(deleteBData.mode === "hard", `expected hard delete mode, got ${deleteBData.mode}`);
  assert(deleteBData.isActive === false, "deleted product response should report isActive false");
  assert(typeof deleteBData.message === "string" && deleteBData.message.includes("permanently deleted"), "hard delete message should explain result");
  pass("Verify product B hard delete response", `mode=${deleteBData.mode}`);
  {
    const gone = await prisma.product.findUnique({ where: { id: productB.id }, select: { id: true } });
    assert(!gone, "product B should be removed from DB");
    const page = await getHtml(`/product/${slugB}`);
    assert(page.status === 404, `deleted product shop page should be 404, got ${page.status}`);
    const categoryPage = await getHtml("/category/bags");
    assert(!categoryPage.html.includes(productBName), "deleted product must not appear on category page");
    const homePage = await getHtml("/");
    assert(!homePage.html.includes(productBName), "deleted product must not appear on home page");
    pass("Shop pages reflect hard delete", `product=${slugB} -> 404, category + home exclude it`);
  }
  expectStatus(
    "ADMIN DELETE already-deleted product -> 404",
    await api(`/api/admin/products/${productB.id}`, { method: "DELETE", cookie: adminCookie }),
    404,
  );

  // --- Soft delete product C (has order history) ---
  const softOrderBody = {
    customerName: `${marker} Soft Customer`,
    phone: "0700123456",
    address: `${marker} Soft Address, Kampala`,
    note: `${marker} soft note`,
    items: [{ variantId: cVariant.id, quantity: 1 }],
  };
  const softOrderRes = await api("/api/orders", { method: "POST", cookie: customerCookie, body: softOrderBody });
  const softOrderData = expectStatus("Create order for product C (stock 5 -> 4)", softOrderRes, 201);
  const softOrderId = softOrderData.orderId as string;
  assert(typeof softOrderId === "string" && softOrderId.length > 0, "order creation should return orderId");
  createdOrderIds.push(softOrderId);
  {
    const stockAfterOrder = await prisma.productVariant.findUniqueOrThrow({ where: { id: cVariant.id }, select: { stock: true } });
    assert(stockAfterOrder.stock === 4, `product C stock should be 4 after order, got ${stockAfterOrder.stock}`);
  }

  const deleteCData = expectStatus(
    "ADMIN DELETE product C (order history -> soft delete)",
    await api(`/api/admin/products/${productC.id}`, { method: "DELETE", cookie: adminCookie }),
    200,
  );
  assert(deleteCData.mode === "soft", `expected soft delete mode, got ${deleteCData.mode}`);
  assert(deleteCData.isActive === false, "soft-deleted product should report isActive false");
  assert(typeof deleteCData.message === "string" && deleteCData.message.includes("order history"), "soft delete message should explain order history");
  pass("Verify product C soft delete response", `mode=${deleteCData.mode}`);
  {
    const softRow = await prisma.product.findUnique({
      where: { id: productC.id },
      select: { isActive: true, variants: { select: { id: true } } },
    });
    assert(softRow, "soft-deleted product row should remain in DB");
    assert(softRow.isActive === false, "soft-deleted product should have isActive=false");
    assert(softRow.variants.length === 1, "soft-deleted product should keep its variants");

    const shopPage = await getHtml(`/product/${slugC}`);
    assert(shopPage.status === 404, `soft-deleted product shop page should be 404, got ${shopPage.status}`);
    const categoryPage = await getHtml("/category/watches");
    assert(!categoryPage.html.includes(productCName), "soft-deleted product must not appear on category page");
    const homePage = await getHtml("/");
    assert(!homePage.html.includes(productCName), "soft-deleted product must not appear on home page");

    const adminList = await getHtml(`/admin/products?q=${encodeURIComponent("Charlie Pouch")}`, adminCookie);
    assert(adminList.status === 200 && adminList.html.includes(productCName), "soft-deleted product should still appear in admin products");
    assert(adminList.html.includes("Inactive"), "soft-deleted product should show Inactive badge in admin");
    pass("Admin + shop reflect soft delete", "shop hidden, admin list shows Inactive");
  }
  {
    const orderPage = await getHtml(`/admin/orders/${softOrderId}`, adminCookie);
    assert(orderPage.status === 200, `admin order detail should render, got ${orderPage.status}`);
    assert(orderPage.html.includes(`${marker} Soft Customer`), "order detail should show customer name");
    assert(orderPage.html.includes(`${marker} Soft Address, Kampala`), "order detail should show delivery address");
    assert(orderPage.html.includes(`${marker} soft note`), "order detail should show note");
    assert(orderPage.html.includes(productCName), "order detail should show product name snapshot");
    assert(orderPage.html.includes(`${cVariant.color} / ${cVariant.size}`), "order detail should show variant label snapshot");
    assert(orderPage.html.includes(formatUGX(30000)), "order detail should show priceAtPurchase / total in UGX");
    pass("Order history survives product soft delete", `order=${softOrderId}`);
  }

  // --- ADMIN users page: all users visible, passwordHash never exposed ---
  {
    const usersPage = await getHtml("/admin/users", adminCookie);
    assert(usersPage.status === 200, `ADMIN /admin/users expected 200, got ${usersPage.status}`);
    for (const user of tempUsers) {
      assert(usersPage.html.includes(user.email), `users page should include ${user.email}`);
    }
    assert(usersPage.html.includes("Current account"), "users page should mark the current account");
    assert(usersPage.html.includes("SUPER_ADMIN only"), "ADMIN should see SUPER_ADMIN-only lock for super admin targets");
    assert(!usersPage.html.includes("passwordHash"), "users page must not contain passwordHash field name");
    assert(!usersPage.html.includes("$2a$") && !usersPage.html.includes("$2b$") && !usersPage.html.includes("$2y$"), "users page must not contain bcrypt hashes");
    pass("ADMIN GET /admin/users", "-> 200 with all users, no password hashes");
  }

  {
    const changeRole = await api(`/api/admin/users/${customerUser.id}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { role: "STAFF" },
    });
    const changed = expectStatus("ADMIN PATCH non-privileged user role (CUSTOMER -> STAFF)", changeRole, 200, { excludes: ["passwordHash"] });
    assert(changed.user.role.name === "STAFF", `role should update to STAFF, got ${changed.user.role.name}`);
    pass("Verify user role change persisted", `role=${changed.user.role.name}`);
  }
  expectStatus(
    "ADMIN cannot assign SUPER_ADMIN role",
    await api(`/api/admin/users/${customerUser.id}`, { method: "PATCH", cookie: adminCookie, body: { role: "SUPER_ADMIN" } }),
    403,
    { includes: "SUPER_ADMIN" },
  );
  expectStatus(
    "ADMIN cannot assign ADMIN role",
    await api(`/api/admin/users/${customerUser.id}`, { method: "PATCH", cookie: adminCookie, body: { role: "ADMIN" } }),
    403,
    { includes: "SUPER_ADMIN" },
  );
  expectStatus(
    "ADMIN cannot edit a SUPER_ADMIN user",
    await api(`/api/admin/users/${superUser.id}`, { method: "PATCH", cookie: adminCookie, body: { role: "CUSTOMER" } }),
    403,
    { includes: "Only a SUPER_ADMIN" },
  );
  expectStatus(
    "ADMIN PATCH user invalid role",
    await api(`/api/admin/users/${customerUser.id}`, { method: "PATCH", cookie: adminCookie, body: { roleId: "no-such-role" } }),
    400,
    { includes: "Role not found" },
  );
  expectStatus(
    "ADMIN PATCH user with no fields",
    await api(`/api/admin/users/${customerUser.id}`, { method: "PATCH", cookie: adminCookie, body: {} }),
    400,
    { includes: "Provide a role or isActive" },
  );
  expectStatus(
    "ADMIN PATCH missing user -> 404",
    await api("/api/admin/users/no-such-user", { method: "PATCH", cookie: adminCookie, body: { role: "STAFF" } }),
    404,
    { includes: "User not found" },
  );
  {
    const superStill = await prisma.user.findUniqueOrThrow({ where: { id: superUser.id }, select: { role: { select: { name: true } }, isActive: true } });
    assert(superStill.role.name === "SUPER_ADMIN" && superStill.isActive, "SUPER_ADMIN target must be unchanged after ADMIN attempts");
    const customerRole = await prisma.user.findUniqueOrThrow({ where: { id: customerUser.id }, select: { role: { select: { name: true } } } });
    assert(customerRole.role.name === "STAFF", "customer target should still be STAFF after blocked attempts");
    pass("Verify ADMIN restrictions left users unchanged", `super admin still SUPER_ADMIN, target still STAFF`);
  }

  // =========================================================================
  // SUPER_ADMIN: assigns roles, cannot demote/deactivate self or last super admin
  // =========================================================================
  {
    const usersPage = await getHtml("/admin/users", superCookie);
    assert(usersPage.status === 200, `SUPER_ADMIN /admin/users expected 200, got ${usersPage.status}`);
    assert(usersPage.html.includes('href="/admin/users"'), "SUPER_ADMIN nav includes Users");
    assert(usersPage.html.includes("Current account"), "SUPER_ADMIN users page marks current account");
    assert(!usersPage.html.includes("SUPER_ADMIN only"), "SUPER_ADMIN should not see locked super-admin rows");
    assert(!usersPage.html.includes("passwordHash"), "SUPER_ADMIN users page must not contain passwordHash");
    pass("SUPER_ADMIN GET /admin/users", "-> 200 with editable roles, no password hashes");
  }

  {
    const assignments: { label: string; body: Record<string, unknown>; expected: string }[] = [
      { label: "SUPER_ADMIN assigns MANAGER by roleId", body: { roleId: roleIds.MANAGER }, expected: "MANAGER" },
      { label: "SUPER_ADMIN assigns ADMIN by role name", body: { role: "ADMIN" }, expected: "ADMIN" },
      { label: "SUPER_ADMIN assigns SUPER_ADMIN by role name", body: { role: "SUPER_ADMIN" }, expected: "SUPER_ADMIN" },
      { label: "SUPER_ADMIN assigns CUSTOMER by role name", body: { role: "CUSTOMER" }, expected: "CUSTOMER" },
    ];
    for (const assignment of assignments) {
      const res = await api(`/api/admin/users/${customerUser.id}`, {
        method: "PATCH",
        cookie: superCookie,
        body: assignment.body,
      });
      const data = expectStatus(assignment.label, res, 200, { excludes: ["passwordHash"] });
      assert(data.user.role.name === assignment.expected, `${assignment.label}: expected ${assignment.expected}, got ${data.user.role.name}`);
      pass(`Verify ${assignment.label}`, `role=${data.user.role.name}`);
    }
    const invalid = await api(`/api/admin/users/${customerUser.id}`, {
      method: "PATCH",
      cookie: superCookie,
      body: { role: "NOT_A_ROLE" },
    });
    expectStatus("SUPER_ADMIN PATCH user invalid role", invalid, 400, { includes: "Role not found" });
  }

  // Self-demotion and self-deactivation are blocked.
  expectStatus(
    "SUPER_ADMIN cannot change own role",
    await api(`/api/admin/users/${superUser.id}`, { method: "PATCH", cookie: superCookie, body: { role: "ADMIN" } }),
    400,
    { includes: "cannot change your own role" },
  );
  expectStatus(
    "SUPER_ADMIN cannot deactivate self",
    await api(`/api/admin/users/${superUser.id}`, { method: "PATCH", cookie: superCookie, body: { isActive: false } }),
    400,
    { includes: "cannot deactivate your own account" },
  );
  {
    const selfRow = await prisma.user.findUniqueOrThrow({ where: { id: superUser.id }, select: { role: { select: { name: true } }, isActive: true } });
    assert(selfRow.role.name === "SUPER_ADMIN" && selfRow.isActive, "SUPER_ADMIN self must remain active SUPER_ADMIN");
    pass("Verify self-protection left SUPER_ADMIN unchanged", "role=SUPER_ADMIN active=true");
  }

  // Last active SUPER_ADMIN protection: temporarily deactivate the seed super admin
  // so the temp SUPER_ADMIN is the only active one, then try to demote self.
  {
    assert(seedSuperAdminOriginalActive === true, "seed SUPER_ADMIN should be active before last-admin test");
    await prisma.user.update({ where: { id: seedSuperAdminId! }, data: { isActive: false } });
    try {
      expectStatus(
        "SUPER_ADMIN cannot demote last active SUPER_ADMIN",
        await api(`/api/admin/users/${superUser.id}`, { method: "PATCH", cookie: superCookie, body: { role: "ADMIN" } }),
        400,
        { includes: "last active SUPER_ADMIN" },
      );
      const stillSuper = await prisma.user.findUniqueOrThrow({ where: { id: superUser.id }, select: { role: { select: { name: true } }, isActive: true } });
      assert(stillSuper.role.name === "SUPER_ADMIN" && stillSuper.isActive, "last SUPER_ADMIN must remain unchanged");
    } finally {
      await prisma.user.update({ where: { id: seedSuperAdminId! }, data: { isActive: true } });
    }
    const restored = await prisma.user.findUniqueOrThrow({ where: { id: seedSuperAdminId! }, select: { isActive: true } });
    assert(restored.isActive === true, "seed SUPER_ADMIN should be restored to active");
    pass("Verify seed SUPER_ADMIN restored active", "active=true");
  }

  // =========================================================================
  // Orders: STAFF status updates, cancel restores stock once, delete guards
  // =========================================================================
  const order1Name = `${marker} Order One`;
  const order1Body = {
    customerName: order1Name,
    phone: "0700111222",
    address: `${marker} Order One Address, Kampala`,
    note: `${marker} order one note`,
    items: [{ variantId: aV1.id, quantity: 2 }],
  };
  const order1Res = await api("/api/orders", { method: "POST", cookie: customerCookie, body: order1Body });
  const order1Data = expectStatus("Create order O1 (2 x variant 1 @ 24000)", order1Res, 201);
  const order1Id = order1Data.orderId as string;
  assert(typeof order1Id === "string" && order1Id.length > 0, "O1 should return orderId");
  createdOrderIds.push(order1Id);
  assert(order1Data.total === 48000, `O1 total should be 48000, got ${order1Data.total}`);
  const order1 = await prisma.order.findUniqueOrThrow({
    where: { id: order1Id },
    select: {
      id: true,
      phone: true,
      total: true,
      status: true,
      paymentStatus: true,
      items: { select: { productName: true, variantLabel: true, priceAtPurchase: true, quantity: true } },
    },
  });
  {
    const stockAfter = await prisma.productVariant.findUniqueOrThrow({ where: { id: aV1.id }, select: { stock: true } });
    assert(stockAfter.stock === 6, `variant 1 stock should be 6 after O1, got ${stockAfter.stock}`);
    assert(order1.items[0]?.priceAtPurchase === 24000, "order item should snapshot priceAtPurchase=24000");
    pass("Verify O1 stock + snapshot", `stock=${stockAfter.stock}, priceAtPurchase=${order1.items[0]?.priceAtPurchase}`);
  }

  // A variant referenced by an order item cannot be deleted.
  expectStatus(
    "MANAGER PATCH product removing a variant with order items -> 409",
    await api(`/api/admin/products/${productA.id}`, {
      method: "PATCH",
      cookie: managerCookie,
      body: { variants: [{ id: aV2.id }, { id: aV3.id }] },
    }),
    409,
    { includes: "Cannot delete variant" },
  );
  {
    const v1Row = await prisma.productVariant.findUnique({
      where: { id: aV1.id },
      select: { id: true, stock: true, isActive: true, _count: { select: { orderItems: true } } },
    });
    assert(v1Row, "variant 1 should still exist after blocked delete");
    assert(v1Row.stock === 6 && v1Row.isActive === true, "variant 1 should be unchanged after blocked delete");
    assert(v1Row._count.orderItems === 1, "variant 1 should still have 1 order item");
    pass("Verify ordered variant retained", "exists, stock=6, active=true, orderItems=1");
  }

  // The same variant can instead be marked inactive (soft-handled) and kept on the order.
  {
    const deactivateRes = await api(`/api/admin/products/${productA.id}`, {
      method: "PATCH",
      cookie: managerCookie,
      body: { variants: [{ id: aV1.id, isActive: false }, { id: aV2.id }, { id: aV3.id }] },
    });
    const deactivated = expectStatus("MANAGER PATCH product deactivating ordered variant (kept)", deactivateRes, 200);
    const v1 = deactivated.product.variants.find((v: any) => v.id === aV1.id);
    assert(v1 && v1.isActive === false && v1.stock === 6, "variant 1 should be inactive with stock 6");
    assert(deactivated.product.variants.length === 3, "all 3 variants should remain");
    pass("Verify variant soft-handled as inactive", "variant 1 inactive, still linked to order");
  }

  // STAFF order pages: list, status filter, detail with snapshots.
  {
    const listPage = await getHtml("/admin/orders", staffCookie);
    assert(listPage.status === 200, `STAFF /admin/orders expected 200, got ${listPage.status}`);
    assert(listPage.html.includes(order1Name), "orders list should include O1 customer");
    assert(listPage.html.includes(order1.phone), "orders list should include customer phone");
    assert(listPage.html.includes(formatUGX(48000)), "orders list should include formatted total");
    const shortId = order1Id.length <= 8 ? order1Id : order1Id.slice(-8);
    const listHtmlNoComments = listPage.html.replace(/<!--[\s\S]*?-->/g, "");
    assert(listHtmlNoComments.includes(`#${shortId}`), "orders list should include short order id");
    assert(listPage.html.includes(`/admin/orders/${order1Id}`), "orders list should link to the full order detail");
    pass("STAFF GET /admin/orders", `-> 200 with short id #${shortId}, customer, phone, UGX total`);

    const pendingPage = await getHtml("/admin/orders?status=PENDING", staffCookie);
    assert(pendingPage.status === 200 && pendingPage.html.includes(order1Name), "PENDING filter should include O1");
    const deliveredPage = await getHtml("/admin/orders?status=DELIVERED", staffCookie);
    assert(deliveredPage.status === 200 && !deliveredPage.html.includes(order1Name), "DELIVERED filter should exclude O1");
    pass("Admin orders filter by status", "PENDING includes O1, DELIVERED excludes O1");

    const detailPage = await getHtml(`/admin/orders/${order1Id}`, staffCookie);
    assert(detailPage.status === 200, `order detail expected 200, got ${detailPage.status}`);
    assert(detailPage.html.includes(order1Name), "order detail should show customer name");
    assert(detailPage.html.includes(order1.phone), "order detail should show phone");
    assert(detailPage.html.includes(`${marker} Order One Address, Kampala`), "order detail should show address");
    assert(detailPage.html.includes(`${marker} order one note`), "order detail should show note");
    assert(detailPage.html.includes(productAUpdatedName), "order detail should show product name snapshot");
    assert(detailPage.html.includes("Black / M"), "order detail should show variant label snapshot");
    assert(detailPage.html.includes(formatUGX(24000)), "order detail should show priceAtPurchase");
    assert(detailPage.html.includes(formatUGX(48000)), "order detail should show order total");
    assert(detailPage.html.includes("Save changes"), "STAFF should see order update form");
    assert(!detailPage.html.includes("Delete order"), "STAFF must not see Delete order button");
    pass("STAFF GET /admin/orders/[id]", "-> 200 with items at priceAtPurchase, customer info, address, note");
  }

  // STAFF order PATCH validation.
  expectStatus(
    "PATCH order empty body",
    await api(`/api/admin/orders/${order1Id}`, { method: "PATCH", cookie: staffCookie, body: {} }),
    400,
    { includes: "Provide a status or paymentStatus" },
  );
  expectStatus(
    "PATCH order invalid status (PROCESSING not updatable)",
    await api(`/api/admin/orders/${order1Id}`, { method: "PATCH", cookie: staffCookie, body: { status: "PROCESSING" } }),
    400,
    { includes: "Invalid status" },
  );
  expectStatus(
    "PATCH order invalid status (BOGUS)",
    await api(`/api/admin/orders/${order1Id}`, { method: "PATCH", cookie: staffCookie, body: { status: "BOGUS" } }),
    400,
    { includes: "Invalid status" },
  );
  expectStatus(
    "PATCH order invalid paymentStatus",
    await api(`/api/admin/orders/${order1Id}`, { method: "PATCH", cookie: staffCookie, body: { paymentStatus: "BOGUS" } }),
    400,
    { includes: "Invalid paymentStatus" },
  );
  expectStatus(
    "PATCH missing order -> 404",
    await api("/api/admin/orders/no-such-order", { method: "PATCH", cookie: staffCookie, body: { status: "CONFIRMED" } }),
    404,
    { includes: "Order not found" },
  );

  // STAFF updates order status + payment status (no stock change except cancel).
  {
    const confirmRes = await api(`/api/admin/orders/${order1Id}`, {
      method: "PATCH",
      cookie: staffCookie,
      body: { status: "CONFIRMED" },
    });
    const confirmed = expectStatus("STAFF PATCH order status PENDING -> CONFIRMED", confirmRes, 200);
    assert(confirmed.order.status === "CONFIRMED" && confirmed.order.paymentStatus === "UNPAID", "order should be CONFIRMED / UNPAID");
    assert(confirmed.stockRestored === false, "non-cancel update should not restore stock");
    {
      const stock = await prisma.productVariant.findUniqueOrThrow({ where: { id: aV1.id }, select: { stock: true } });
      assert(stock.stock === 6, "stock should stay 6 after status update");
    }

    const confirmedPage = await getHtml("/admin/orders?status=CONFIRMED", staffCookie);
    assert(confirmedPage.status === 200 && confirmedPage.html.includes(order1Name), "CONFIRMED filter should include O1");
    const pendingAfter = await getHtml("/admin/orders?status=PENDING", staffCookie);
    assert(pendingAfter.status === 200 && !pendingAfter.html.includes(order1Name), "PENDING filter should exclude confirmed O1");
    pass("Verify order status filter after update", "CONFIRMED includes O1, PENDING excludes O1");

    const shipRes = await api(`/api/admin/orders/${order1Id}`, {
      method: "PATCH",
      cookie: staffCookie,
      body: { status: "SHIPPED", paymentStatus: "PAID" },
    });
    const shipped = expectStatus("STAFF PATCH order status+payment (SHIPPED / PAID)", shipRes, 200);
    assert(shipped.order.status === "SHIPPED" && shipped.order.paymentStatus === "PAID", "order should be SHIPPED / PAID");
    assert(shipped.stockRestored === false, "shipping/payment update should not restore stock");
    {
      const stock = await prisma.productVariant.findUniqueOrThrow({ where: { id: aV1.id }, select: { stock: true } });
      assert(stock.stock === 6, "stock should stay 6 after SHIPPED/PAID update");
      pass("Verify stock after non-cancel updates", "stock=6 unchanged");
    }
  }

  // Order delete guards before cancellation.
  expectStatus(
    "ADMIN DELETE non-cancelled order -> 400",
    await api(`/api/admin/orders/${order1Id}`, { method: "DELETE", cookie: adminCookie }),
    400,
    { includes: "Only cancelled orders can be deleted" },
  );

  // Cancel restores stock exactly once, even with repeated / payment-only calls.
  {
    const cancelRes = await api(`/api/admin/orders/${order1Id}`, {
      method: "PATCH",
      cookie: staffCookie,
      body: { status: "CANCELLED" },
    });
    const cancelled = expectStatus("STAFF PATCH order -> CANCELLED restores stock", cancelRes, 200);
    assert(cancelled.order.status === "CANCELLED", "order should be CANCELLED");
    assert(cancelled.order.paymentStatus === "PAID", "payment status should be preserved when omitted");
    assert(cancelled.stockRestored === true, "first cancellation should report stockRestored=true");
    {
      const stock = await prisma.productVariant.findUniqueOrThrow({ where: { id: aV1.id }, select: { stock: true } });
      assert(stock.stock === 8, `stock should be restored 6 -> 8, got ${stock.stock}`);
      pass("Verify first cancel restores stock", "stock 6 -> 8");
    }

    const cancelAgain = await api(`/api/admin/orders/${order1Id}`, {
      method: "PATCH",
      cookie: staffCookie,
      body: { status: "CANCELLED" },
    });
    const second = expectStatus("STAFF PATCH order -> CANCELLED again (idempotent)", cancelAgain, 200);
    assert(second.order.status === "CANCELLED" && second.stockRestored === false, "second cancel must not restore stock");
    {
      const stock = await prisma.productVariant.findUniqueOrThrow({ where: { id: aV1.id }, select: { stock: true } });
      assert(stock.stock === 8, `stock must remain 8 after second cancel, got ${stock.stock}`);
      pass("Verify second cancel does not restore stock again", "stock remains 8");
    }

    const paymentOnly = await api(`/api/admin/orders/${order1Id}`, {
      method: "PATCH",
      cookie: staffCookie,
      body: { paymentStatus: "REFUNDED" },
    });
    const refunded = expectStatus("STAFF PATCH cancelled order payment only (REFUNDED)", paymentOnly, 200);
    assert(refunded.order.paymentStatus === "REFUNDED" && refunded.order.status === "CANCELLED", "payment should become REFUNDED on cancelled order");
    assert(refunded.stockRestored === false, "payment-only update must not restore stock");
    {
      const stock = await prisma.productVariant.findUniqueOrThrow({ where: { id: aV1.id }, select: { stock: true } });
      assert(stock.stock === 8, `stock must remain 8 after payment-only update, got ${stock.stock}`);
      pass("Verify payment-only update does not restore stock", "stock remains 8");
    }

    expectStatus(
      "PATCH reopening CANCELLED order -> 400",
      await api(`/api/admin/orders/${order1Id}`, { method: "PATCH", cookie: staffCookie, body: { status: "CONFIRMED" } }),
      400,
      { includes: "cannot be reopened" },
    );
    {
      const row = await prisma.order.findUniqueOrThrow({ where: { id: order1Id }, select: { status: true, paymentStatus: true } });
      const stock = await prisma.productVariant.findUniqueOrThrow({ where: { id: aV1.id }, select: { stock: true } });
      assert(row.status === "CANCELLED" && row.paymentStatus === "REFUNDED", "order should stay CANCELLED / REFUNDED");
      assert(stock.stock === 8, "stock should stay 8 after blocked reopen");
      pass("Verify cancelled order unchanged after reopen attempt", "status=CANCELLED payment=REFUNDED stock=8");
    }
  }

  // Only order:delete can delete a CANCELLED order, and deleting does not restore stock again.
  expectStatus(
    "STAFF DELETE cancelled order -> 403",
    await api(`/api/admin/orders/${order1Id}`, { method: "DELETE", cookie: staffCookie }),
    403,
    { includes: "order:delete" },
  );
  expectStatus(
    "MANAGER DELETE cancelled order -> 403",
    await api(`/api/admin/orders/${order1Id}`, { method: "DELETE", cookie: managerCookie }),
    403,
    { includes: "order:delete" },
  );
  {
    const deleted = expectStatus(
      "ADMIN DELETE cancelled order -> 200",
      await api(`/api/admin/orders/${order1Id}`, { method: "DELETE", cookie: adminCookie }),
      200,
    );
    assert(deleted.deleted === true && deleted.id === order1Id, "delete response should confirm order id");
    const orderRow = await prisma.order.findUnique({ where: { id: order1Id }, select: { id: true } });
    assert(!orderRow, "order should be removed from DB");
    const itemCount = await prisma.orderItem.count({ where: { orderId: order1Id } });
    assert(itemCount === 0, "order items should cascade delete with order");
    const stock = await prisma.productVariant.findUniqueOrThrow({ where: { id: aV1.id }, select: { stock: true } });
    assert(stock.stock === 8, `deleting cancelled order must not restore stock again, got ${stock.stock}`);
    pass("Verify deleted order + cascade + stock", "order gone, items=0, stock=8");
  }
  expectStatus(
    "ADMIN DELETE same order again -> 404",
    await api(`/api/admin/orders/${order1Id}`, { method: "DELETE", cookie: adminCookie }),
    404,
    { includes: "Order not found" },
  );

  // =========================================================================
  // Paid vs unpaid orders and dashboard statistics
  // =========================================================================
  const paidCustomerName = `${marker} Paid Customer`;
  const createPaid = await api("/api/orders", {
    method: "POST",
    cookie: customerCookie,
    body: {
      customerName: paidCustomerName,
      phone: "0700333444",
      address: `${marker} Paid Address, Kampala`,
      items: [{ variantId: aV3.id, quantity: 1 }],
    },
  });
  const paidOrderData = expectStatus("Create order O3 for revenue (1 x variant 3 @ 26000)", createPaid, 201);
  const paidOrderId = paidOrderData.orderId as string;
  createdOrderIds.push(paidOrderId);
  assert(paidOrderData.total === 26000, `O3 total should be 26000, got ${paidOrderData.total}`);

  const guestPendingName = `${marker} Guest Pending`;
  const createPending = await api("/api/orders", {
    method: "POST",
    body: {
      customerName: guestPendingName,
      phone: "0700555666",
      address: `${marker} Guest Address, Kampala`,
      items: [{ variantId: aV3.id, quantity: 1 }],
    },
  });
  const pendingOrderData = expectStatus("Create guest order O4 (remains PENDING/UNPAID)", createPending, 201);
  const pendingOrderId = pendingOrderData.orderId as string;
  createdOrderIds.push(pendingOrderId);
  assert(pendingOrderData.total === 26000, `O4 total should be 26000, got ${pendingOrderData.total}`);
  {
    const v3Stock = await prisma.productVariant.findUniqueOrThrow({ where: { id: aV3.id }, select: { stock: true } });
    assert(v3Stock.stock === 1, `variant 3 stock should be 1 after two orders, got ${v3Stock.stock}`);
    pass("Verify variant 3 stock after O3 + O4", "3 -> 1 (low stock)");
  }

  {
    const markPaid = await api(`/api/admin/orders/${paidOrderId}`, {
      method: "PATCH",
      cookie: staffCookie,
      body: { status: "DELIVERED", paymentStatus: "PAID" },
    });
    const paid = expectStatus("STAFF PATCH O3 DELIVERED / PAID", markPaid, 200);
    assert(paid.order.status === "DELIVERED" && paid.order.paymentStatus === "PAID", "O3 should be DELIVERED / PAID");
    assert(paid.stockRestored === false, "paid update should not restore stock");
    {
      const v3Stock = await prisma.productVariant.findUniqueOrThrow({ where: { id: aV3.id }, select: { stock: true } });
      assert(v3Stock.stock === 1, "variant 3 stock should stay 1 after payment update");
    }
  }

  {
    const deliveredPage = await getHtml("/admin/orders?status=DELIVERED", adminCookie);
    assert(deliveredPage.status === 200 && deliveredPage.html.includes(paidCustomerName), "DELIVERED filter should include paid O3");
    assert(!deliveredPage.html.includes(guestPendingName), "DELIVERED filter should exclude pending O4");
    const pendingPage = await getHtml("/admin/orders?status=PENDING", adminCookie);
    assert(pendingPage.status === 200 && pendingPage.html.includes(guestPendingName), "PENDING filter should include O4");
    assert(!pendingPage.html.includes(paidCustomerName), "PENDING filter should exclude delivered O3");
    pass("Admin orders filter after statuses", "DELIVERED has O3 only, PENDING has O4");
  }

  {
    function statText(html: string, key: string): string | null {
      const index = html.indexOf(`data-stat="${key}"`);
      if (index < 0) return null;
      const segment = html.slice(index, index + 1500).replace(/<!--[\s\S]*?-->/g, "");
      const match = segment.match(/<p[^>]*>[\s\S]*?<\/p>\s*<p[^>]*>([\s\S]*?)<\/p>/);
      if (!match) return null;
      return match[1]
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;|\u00a0/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    const [totalProducts, totalOrders, pendingOrders, lowStock, paidAgg] = await Promise.all([
      prisma.product.count(),
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.productVariant.count({ where: { stock: { lte: 3 } } }),
      prisma.order.aggregate({ _sum: { total: true }, where: { paymentStatus: "PAID" } }),
    ]);
    const revenue = paidAgg._sum.total ?? 0;
    assert(revenue >= 26000, `revenue should include the paid O3 total, got ${revenue}`);
    const recentOrders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, customerName: true, total: true, status: true },
    });

    const dash = await getHtml("/admin", staffCookie);
    assert(dash.status === 200, `STAFF dashboard expected 200, got ${dash.status}`);
    assert(statText(dash.html, "total-products") === String(totalProducts), `total-products stat should be ${totalProducts}, got ${statText(dash.html, "total-products")}`);
    assert(statText(dash.html, "total-orders") === String(totalOrders), `total-orders stat should be ${totalOrders}, got ${statText(dash.html, "total-orders")}`);
    assert(statText(dash.html, "pending-orders") === String(pendingOrders), `pending-orders stat should be ${pendingOrders}, got ${statText(dash.html, "pending-orders")}`);
    assert(statText(dash.html, "revenue") === formatUGX(revenue), `revenue stat should be ${formatUGX(revenue)}, got ${statText(dash.html, "revenue")}`);
    assert(statText(dash.html, "low-stock") === String(lowStock), `low-stock stat should be ${lowStock}, got ${statText(dash.html, "low-stock")}`);
    pass(
      "Dashboard stats match DB",
      `products=${totalProducts} orders=${totalOrders} pending=${pendingOrders} revenue=${formatUGX(revenue)} lowStock=${lowStock}`,
    );

    assert(dash.html.includes("Low-stock variants"), "dashboard should render low-stock section");
    assert(dash.html.includes("Recent orders"), "dashboard should render recent orders section");
    for (const recent of recentOrders) {
      assert(dash.html.includes(`/admin/orders/${recent.id}`), `dashboard should link recent order ${recent.id}`);
    }
    assert(dash.html.includes(guestPendingName), "dashboard recent orders should include latest guest order");
    pass("Dashboard recent orders", `shows latest ${recentOrders.length} with admin links`);

    // Sanity check that revenue excludes the UNPAID pending order (26,000).
    if (pendingOrders > 0) {
      assert(
        statText(dash.html, "revenue") !== formatUGX(revenue + 26000),
        "revenue must not include the unpaid pending order",
      );
    }

    const adminDash = await getHtml("/admin", adminCookie);
    assert(adminDash.status === 200, "ADMIN dashboard should render");
    assert(statText(adminDash.html, "revenue") === formatUGX(revenue), "ADMIN dashboard revenue should match");
    assert(statText(adminDash.html, "total-products") === String(totalProducts), "ADMIN dashboard product count should match");
    pass("ADMIN dashboard stats match", `revenue=${formatUGX(revenue)} products=${totalProducts}`);
  }
}

main()
  .catch((error) => {
    console.error("ADMIN TEST FAILED:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await cleanup();
    } catch (error) {
      console.error("CLEANUP FAILED:", error);
      process.exitCode = 1;
    }
    await prisma.$disconnect();
  });


