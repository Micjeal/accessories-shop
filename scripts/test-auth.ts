import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3100";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const testEmail = `step3-test-${Date.now()}@example.com`;
const testPassword = "TestPass123!";
const testName = "Step 3 Test";
let createdUserId: string | null = null;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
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
      const res = await fetch(`${BASE}/login`, { redirect: "manual" });
      if (res.status < 500) return;
    } catch {
      // not ready yet
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("Dev server did not become ready in time");
}

async function jsonPost(path: string, body: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  return { res, data };
}

async function main() {
  await waitForServer();

  // --- 1. /admin without cookie is redirected by proxy ---
  {
    const res = await fetch(`${BASE}/admin`, { redirect: "manual" });
    const location = res.headers.get("location") ?? "";
    console.log(`GET /admin (no cookie) -> ${res.status} Location: ${location}`);
    assert([307, 308, 302, 303].includes(res.status), "proxy should redirect /admin");
    assert(
      location.includes("/login?next=") && decodeURIComponent(location).includes("/admin"),
      "redirect should target /login?next=/admin",
    );
  }

  // --- 2. Invalid JSON body is rejected safely ---
  {
    const res = await fetch(`${BASE}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not-json",
    });
    const data = await res.json();
    console.log(`POST /api/auth/register (bad JSON) -> ${res.status} ${data.error}`);
    assert(res.status === 400, "bad JSON should be 400");
  }

  // --- 3. Register a test customer (with attempted role injection) ---
  {
    const { res, data } = await jsonPost("/api/auth/register", {
      name: testName,
      email: testEmail,
      phone: "+256700000001",
      password: testPassword,
      role: "SUPER_ADMIN",
      roleId: "injected-role-id",
    });
    console.log(
      `POST /api/auth/register (customer, injected role) -> ${res.status} role=${data?.role?.name} permissions=${JSON.stringify(data?.permissions)}`,
    );
    assert(res.status === 201, `register expected 201, got ${res.status}: ${JSON.stringify(data)}`);
    createdUserId = data.id;
    assert(data.role?.name === "CUSTOMER", "role must be forced to CUSTOMER");
    assert(!("passwordHash" in data), "response must not include passwordHash");
    assert(
      Array.isArray(data.permissions) &&
        data.permissions.length === 2 &&
        data.permissions.includes("product:view") &&
        data.permissions.includes("order:view"),
      "customer should have product:view and order:view",
    );
    assert(getSessionCookie(res), "register should set a session cookie");

    const dbUser = await prisma.user.findUnique({
      where: { email: testEmail },
      select: { role: { select: { name: true } }, passwordHash: true },
    });
    assert(dbUser?.role.name === "CUSTOMER", "DB role should be CUSTOMER");
    assert(dbUser.passwordHash !== testPassword && dbUser.passwordHash.startsWith("$2"), "password must be bcrypt hashed");
    console.log("DB check: role=CUSTOMER, password is bcrypt-hashed");
  }

  // --- 4. Duplicate email -> 409 ---
  {
    const { res, data } = await jsonPost("/api/auth/register", {
      name: "Duplicate Test",
      email: testEmail.toUpperCase(),
      password: testPassword,
    });
    console.log(`POST /api/auth/register (duplicate) -> ${res.status} ${data?.error}`);
    assert(res.status === 409, "duplicate email should be 409");
  }

  // --- 5. Login failures share the same generic message ---
  let wrongPasswordMessage = "";
  {
    const wrongPw = await jsonPost("/api/auth/login", {
      email: testEmail,
      password: "WrongPass123!",
    });
    console.log(`POST /api/auth/login (wrong password) -> ${wrongPw.res.status} ${wrongPw.data?.error}`);
    assert(wrongPw.res.status === 401, "wrong password should be 401");
    assert(wrongPw.data?.error === "Invalid email or password", "generic 401 message");
    wrongPasswordMessage = wrongPw.data.error;

    const unknown = await jsonPost("/api/auth/login", {
      email: `nobody-${Date.now()}@example.com`,
      password: testPassword,
    });
    console.log(`POST /api/auth/login (unknown email) -> ${unknown.res.status} ${unknown.data?.error}`);
    assert(unknown.res.status === 401, "unknown email should be 401");
    assert(unknown.data?.error === wrongPasswordMessage, "unknown email must use same generic message");
  }

  // --- 6. Login as the customer ---
  let loginCookie = "";
  {
    const { res, data } = await jsonPost("/api/auth/login", {
      email: testEmail,
      password: testPassword,
    });
    console.log(
      `POST /api/auth/login (valid) -> ${res.status} role=${data?.role?.name} permissions=${JSON.stringify(data?.permissions)}`,
    );
    assert(res.status === 200, "valid login should be 200");
    assert(data.role?.name === "CUSTOMER", "login should return role name");
    assert(!("passwordHash" in data), "login response must not include passwordHash");
    assert(Array.isArray(data.permissions) && data.permissions.length === 2, "login should return permissions");
    loginCookie = getSessionCookie(res) ?? "";
    assert(loginCookie.length > 0, "login should set a session cookie");
  }

  // --- 7. /api/auth/me ---
  {
    const noCookie = await fetch(`${BASE}/api/auth/me`);
    console.log(`GET /api/auth/me (no cookie) -> ${noCookie.status}`);
    assert(noCookie.status === 401, "me without cookie should be 401");

    const res = await fetch(`${BASE}/api/auth/me`, {
      headers: { Cookie: `session=${loginCookie}` },
    });
    const data = await res.json();
    console.log(`GET /api/auth/me (customer cookie) -> ${res.status} email=${data?.email} role=${data?.role?.name}`);
    assert(res.status === 200, "me with cookie should be 200");
    assert(data.email === testEmail && data.role?.name === "CUSTOMER", "me should return current user");
    assert(!("passwordHash" in data), "me must not include passwordHash");
  }

  // --- 8. Customer visiting /admin sees 403 message, not the dashboard ---
  {
    const res = await fetch(`${BASE}/admin`, {
      headers: { Cookie: `session=${loginCookie}` },
      redirect: "manual",
    });
    const html = await res.text();
    console.log(
      `GET /admin (CUSTOMER cookie) -> ${res.status} contains403=${html.includes("403")} containsAccessDenied=${html.includes("Access denied")} containsDashboard=${html.includes("Dashboard coming soon")}`,
    );
    assert(html.includes("Access denied") && html.includes("403"), "CUSTOMER should see 403 message");
    assert(!html.includes("Dashboard coming soon"), "CUSTOMER must not see admin dashboard");
  }

  // --- 9. Header reflects session (name, no Admin link for CUSTOMER) ---
  {
    const res = await fetch(`${BASE}/`, {
      headers: { Cookie: `session=${loginCookie}` },
    });
    const html = await res.text();
    const hasName = html.includes(testName);
    const hasAdminLink = html.includes('href="/admin"');
    console.log(`GET / (customer cookie) -> ${res.status} headerShowsName=${hasName} headerShowsAdminLink=${hasAdminLink}`);
    assert(res.status === 200, "home should render");
    assert(hasName, "header should show user name when logged in");
    assert(!hasAdminLink, "CUSTOMER should not see Admin link");
  }

  // --- 10. Logout clears the cookie ---
  {
    const res = await fetch(`${BASE}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: `session=${loginCookie}` },
    });
    const data = await res.json();
    const setCookies = res.headers.getSetCookie?.() ?? [];
    const sessionSetCookie = setCookies.find((c) => c.startsWith("session=")) ?? "";
    console.log(
      `POST /api/auth/logout -> ${res.status} body=${JSON.stringify(data)} clearsCookie=${/max-age=0/i.test(sessionSetCookie)}`,
    );
    assert(res.status === 200 && data.ok === true, "logout should return ok");
    assert(/max-age=0/i.test(sessionSetCookie), "logout should expire the session cookie");
    assert(getSessionCookie(res) === null, "session cookie should be cleared");

    const meAfter = await fetch(`${BASE}/api/auth/me`);
    console.log(`GET /api/auth/me (after logout) -> ${meAfter.status}`);
    assert(meAfter.status === 401, "me after logout should be 401");
  }
}

main()
  .then(() => {
    console.log("ALL AUTH TESTS PASSED");
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (createdUserId) {
      await prisma.user.delete({ where: { id: createdUserId } }).catch(() => undefined);
    }
    const remaining = await prisma.user.count({ where: { email: testEmail } });
    console.log(`cleanup: test customer removed=${remaining === 0}`);
    await prisma.$disconnect();
  });
