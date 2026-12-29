import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "../src/generated/prisma/client";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3100";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const runId = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
const marker = `Step5 Test ${runId}`;
const testPassword = "TestPass123!";
const emailA = `step5-a-${runId}@example.com`;
const emailB = `step5-b-${runId}@example.com`;

const testUserIds: string[] = [];
const createdOrderIds: string[] = [];
const originalStocks = new Map<string, number>();
let baseline = { users: 0, orders: 0, orderItems: 0, products: 0, variants: 0 };

type VariantRow = {
  id: string;
  sku: string | null;
  color: string;
  size: string;
  price: number;
  stock: number;
  product: { id: string; name: string; isActive: boolean };
};

type Customer = { id: string; cookie: string };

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
    } catch {
      // not ready yet
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Dev server at ${BASE} did not become ready in time`);
}

async function postOrder(body: unknown, cookie?: string) {
  const res = await fetch(`${BASE}/api/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: `session=${cookie}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  return { res, data };
}

async function expectOrderError(
  label: string,
  body: unknown,
  expectedStatus: number,
  include?: string,
) {
  const { res, data } = await postOrder(body);
  assert(
    res.status === expectedStatus,
    `${label}: expected ${expectedStatus}, got ${res.status} ${JSON.stringify(data)}`,
  );
  const message = typeof data?.error === "string" ? data.error : "";
  assert(message.length > 0, `${label}: expected a clear error message`);
  if (include) {
    assert(
      message.includes(include),
      `${label}: expected error to include ${JSON.stringify(include)}, got ${JSON.stringify(message)}`,
    );
  }
  pass(label, `-> ${res.status} "${message}"`);
  return message;
}

async function registerCustomer(name: string, email: string, phone: string): Promise<Customer> {
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, phone, password: testPassword }),
  });
  const data = await res.json().catch(() => null);
  assert(res.status === 201, `register ${email} expected 201, got ${res.status}: ${JSON.stringify(data)}`);
  assert(typeof data?.id === "string", "register should return user id");
  const cookie = getSessionCookie(res);
  assert(cookie, "register should set session cookie");
  testUserIds.push(data.id);
  return { id: data.id, cookie };
}

async function getPage(path: string, cookie?: string) {
  return fetch(`${BASE}${path}`, {
    headers: cookie ? { Cookie: `session=${cookie}` } : {},
    redirect: "manual",
  });
}

async function stockOf(variantId: string): Promise<number> {
  const row = await prisma.productVariant.findUniqueOrThrow({
    where: { id: variantId },
    select: { stock: true },
  });
  return row.stock;
}

async function cleanup() {
  const userEmails = [emailA, emailB];
  const orderWhere: Prisma.OrderWhereInput = {
    OR: [
      { customerName: { contains: marker } },
      { id: { in: createdOrderIds } },
      ...(testUserIds.length > 0 ? [{ userId: { in: testUserIds } }] : []),
    ],
  };

  const deletedOrders = await prisma.order.deleteMany({ where: orderWhere });

  for (const [id, stock] of originalStocks) {
    await prisma.productVariant.update({ where: { id }, data: { stock } });
  }

  const deletedUsers = await prisma.user.deleteMany({
    where: {
      OR: [{ id: { in: testUserIds } }, { email: { in: userEmails } }],
    },
  });

  const leftoverOrders = await prisma.order.count({ where: orderWhere });
  const leftoverUsers = await prisma.user.count({
    where: { OR: [{ id: { in: testUserIds } }, { email: { in: userEmails } }] },
  });
  const finalStocks = await prisma.productVariant.findMany({
    where: { id: { in: [...originalStocks.keys()] } },
    select: { id: true, sku: true, stock: true },
  });
  const wrongStocks = finalStocks.filter((row) => row.stock !== originalStocks.get(row.id));

  const counts = {
    users: await prisma.user.count(),
    orders: await prisma.order.count(),
    orderItems: await prisma.orderItem.count(),
    products: await prisma.product.count(),
    variants: await prisma.productVariant.count(),
  };

  console.log(
    `CLEANUP removedOrders=${deletedOrders.count} removedUsers=${deletedUsers.count} leftoverOrders=${leftoverOrders} leftoverUsers=${leftoverUsers} stocksRestored=${wrongStocks.length === 0}`,
  );
  console.log(
    `FINAL COUNTS users=${counts.users} orders=${counts.orders} orderItems=${counts.orderItems} products=${counts.products} productVariants=${counts.variants}`,
  );

  assert(leftoverOrders === 0, "all test orders should be deleted");
  assert(leftoverUsers === 0, "all test users should be deleted");
  assert(wrongStocks.length === 0, `variant stocks not restored: ${JSON.stringify(wrongStocks)}`);
  assert(counts.users === baseline.users, "user count should match baseline");
  assert(counts.orders === baseline.orders, "order count should match baseline");
  assert(counts.orderItems === baseline.orderItems, "orderItem count should match baseline");
  assert(counts.products === baseline.products, "product count should match baseline");
  assert(counts.variants === baseline.variants, "variant count should match baseline");
  console.log("CLEANUP VERIFIED: baseline counts and stock restored");
}

async function main() {
  await waitForServer();

  baseline = {
    users: await prisma.user.count(),
    orders: await prisma.order.count(),
    orderItems: await prisma.orderItem.count(),
    products: await prisma.product.count(),
    variants: await prisma.productVariant.count(),
  };
  console.log(
    `BASELINE users=${baseline.users} orders=${baseline.orders} orderItems=${baseline.orderItems} products=${baseline.products} productVariants=${baseline.variants}`,
  );

  const skus = [
    "CLW-BRN-42",
    "CLW-BLK-42",
    "RRS-TOR-OS",
    "TGS-CLR-61",
    "FC20-BLK-UK",
    "CET-BEI-MD",
  ];
  const variantRows = await prisma.productVariant.findMany({
    where: { sku: { in: skus } },
    select: {
      id: true,
      sku: true,
      color: true,
      size: true,
      price: true,
      stock: true,
      product: { select: { id: true, name: true, isActive: true } },
    },
  });
  const bySku = new Map<string, VariantRow>();
  for (const row of variantRows) {
    if (row.sku) bySku.set(row.sku, row);
    originalStocks.set(row.id, row.stock);
  }
  const v = (sku: string): VariantRow => {
    const row = bySku.get(sku);
    assert(row, `seed variant ${sku} should exist`);
    return row;
  };

  const watchBrown42 = v("CLW-BRN-42"); // price 85000, stock 8
  const watchBlack42 = v("CLW-BLK-42"); // price 85000, stock 5
  const retroTortoise = v("RRS-TOR-OS"); // price 35000, stock 12
  const screenProtector = v("TGS-CLR-61"); // price 15000, stock 0
  const chargerBlack = v("FC20-BLK-UK"); // price 42000, stock 6 (product base price is 40000)
  const toteBeige = v("CET-BEI-MD"); // price 45000, stock 10

  assert(watchBrown42.product.isActive && watchBlack42.product.isActive, "watch product should be active");
  assert(chargerBlack.price === 42000 && chargerBlack.product.name === "20W Fast Charger", "charger variant price fixture");
  assert(screenProtector.stock === 0, "screen protector should be out of stock");
  console.log(
    `FIXTURES watchBrown42(stock=${watchBrown42.stock}, price=${watchBrown42.price}) watchBlack42(stock=${watchBlack42.stock}) retro(stock=${retroTortoise.stock}) screenProtector(stock=${screenProtector.stock}) chargerBlack(stock=${chargerBlack.stock}, price=${chargerBlack.price}) toteBeige(stock=${toteBeige.stock})`,
  );

  // --- 1. Input validation ---
  {
    const before = { orders: await prisma.order.count(), items: await prisma.orderItem.count() };
    const base = {
      customerName: `${marker} Validation`,
      phone: "0700123456",
      address: "Kampala",
      items: [{ variantId: watchBrown42.id, quantity: 1 }],
    };

    const badJsonRes = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not-json",
    });
    assert(badJsonRes.status === 400, "malformed JSON should be 400");
    pass("validation: malformed JSON", `-> ${badJsonRes.status}`);

    await expectOrderError("validation: empty items", { ...base, items: [] }, 400, "at least one item");
    await expectOrderError("validation: blank customerName", { ...base, customerName: "   " }, 400, "name");
    await expectOrderError("validation: blank address", { ...base, address: "  " }, 400, "address");
    await expectOrderError("validation: invalid phone (0800...)", { ...base, phone: "0800123456" }, 400, "phone");
    await expectOrderError("validation: invalid phone (+254...)", { ...base, phone: "+254700123456" }, 400, "phone");
    await expectOrderError(
      "validation: quantity 0",
      { ...base, items: [{ variantId: watchBrown42.id, quantity: 0 }] },
      400,
      "quantity",
    );
    await expectOrderError(
      "validation: quantity 100",
      { ...base, items: [{ variantId: watchBrown42.id, quantity: 100 }] },
      400,
      "quantity",
    );
    await expectOrderError(
      "validation: fractional quantity 1.5",
      { ...base, items: [{ variantId: watchBrown42.id, quantity: 1.5 }] },
      400,
      "quantity",
    );
    await expectOrderError(
      "validation: duplicate variantIds rejected",
      {
        ...base,
        items: [
          { variantId: watchBrown42.id, quantity: 1 },
          { variantId: watchBrown42.id, quantity: 2 },
        ],
      },
      400,
      "Duplicate",
    );

    const after = { orders: await prisma.order.count(), items: await prisma.orderItem.count() };
    assert(after.orders === before.orders, "validation failures must not create orders");
    assert(after.items === before.items, "validation failures must not create order items");
    assert((await stockOf(watchBrown42.id)) === watchBrown42.stock, "validation failures must not change stock");
    pass("validation: no orders or stock changes for rejected input", `orders ${before.orders} -> ${after.orders}`);
  }

  // Register test customers before order tests.
  const customerA = await registerCustomer("Step5 Customer A", emailA, "0700111222");
  const customerB = await registerCustomer("Step5 Customer B", emailB, "0700222333");
  console.log(`CUSTOMERS registered A=${customerA.id} B=${customerB.id}`);

  // --- 2. Tampered price/total/status fields are ignored; guest order valid ---
  let guestOrderId = "";
  let guestOrderNumber = "";
  {
    const expectedTotal = watchBrown42.price * 2 + retroTortoise.price * 1;
    const { res, data } = await postOrder({
      customerName: `${marker} Guest`,
      phone: "0700 123 456",
      address: "Plot 12 Kampala Road, Kampala",
      note: "Call on arrival",
      // Everything below is client-tampered and must be ignored.
      total: 1,
      subtotal: 1,
      shippingFee: 0,
      status: "PAID",
      paymentStatus: "PAID",
      items: [
        {
          variantId: watchBrown42.id,
          quantity: 2,
          price: 1,
          unitPrice: 1,
          lineTotal: 1,
          productName: "Hacked product name",
        },
        {
          variantId: retroTortoise.id,
          quantity: 1,
          price: 1,
          unitPrice: 1,
          lineTotal: 1,
        },
      ],
    });

    assert(res.status === 201, `tampered price order expected 201, got ${res.status}: ${JSON.stringify(data)}`);
    assert(typeof data?.orderId === "string" && data.orderId.length > 0, "response should include orderId");
    assert(data.total === expectedTotal, `order total should be DB total ${expectedTotal}, got ${data.total}`);
    assert(data.status === "PENDING" && data.paymentStatus === "UNPAID", "response status should be PENDING/UNPAID");
    guestOrderId = data.orderId;
    guestOrderNumber = typeof data.orderNumber === "string" ? data.orderNumber : "";
    createdOrderIds.push(guestOrderId);

    const order = await prisma.order.findUniqueOrThrow({
      where: { id: guestOrderId },
      include: { items: { orderBy: { productName: "asc" } } },
    });
    assert(order.total === expectedTotal, `DB total should be ${expectedTotal}, got ${order.total}`);
    assert(order.subtotal === expectedTotal, "DB subtotal should be recomputed from DB prices");
    assert(order.shippingFee === 0, "shipping fee should be 0");
    assert(order.status === "PENDING" && order.paymentStatus === "UNPAID", "DB status should be PENDING/UNPAID");
    assert(order.userId === null, "guest order userId should be null");
    assert(order.phone === "+256700123456", `phone should normalize, got ${order.phone}`);
    assert(order.note === "Call on arrival", "optional note should be saved");
    assert(order.items.length === 2, "should create 2 order items");

    const watchItem = order.items.find((item) => item.variantId === watchBrown42.id);
    const retroItem = order.items.find((item) => item.variantId === retroTortoise.id);
    assert(watchItem && retroItem, "both order items should reference their variants");
    assert(watchItem.productName === "Classic Leather Watch", "productName should be DB snapshot");
    assert(watchItem.variantLabel === `${watchBrown42.color} / ${watchBrown42.size}`, "variantLabel snapshot");
    assert(watchItem.priceAtPurchase === watchBrown42.price, `watch priceAtPurchase ${watchItem.priceAtPurchase}`);
    assert(watchItem.quantity === 2 && watchItem.lineTotal === 170000, "watch line total");
    assert(retroItem.productName === "Retro Round Sunglasses", "retro product name snapshot");
    assert(retroItem.priceAtPurchase === retroTortoise.price, `retro priceAtPurchase ${retroItem.priceAtPurchase}`);
    assert(retroItem.lineTotal === 35000, "retro line total");

    assert(
      (await stockOf(watchBrown42.id)) === watchBrown42.stock - 2,
      "watch stock decremented by exactly 2",
    );
    assert(
      (await stockOf(retroTortoise.id)) === retroTortoise.stock - 1,
      "retro stock decremented by exactly 1",
    );
    pass(
      "tampered price/total/status ignored",
      `client total=1 -> DB total=${order.total}, status=${order.status}/${order.paymentStatus}`,
    );
    pass(
      "valid guest order created",
      `id=${order.id} userId=null stock ${watchBrown42.stock}->${watchBrown42.stock - 2}, ${retroTortoise.stock}->${retroTortoise.stock - 1}`,
    );
  }

  // --- 3. Quantity exceeding stock rejected, whole order rolled back ---
  {
    const ordersBefore = await prisma.order.count();
    const itemsBefore = await prisma.orderItem.count();
    const watchStockBefore = await stockOf(watchBrown42.id);
    const blackStockBefore = await stockOf(watchBlack42.id);
    assert(blackStockBefore === 5, "fixture watchBlack42 stock should be 5");

    const message = await expectOrderError(
      "order quantity exceeding stock rejected",
      {
        customerName: `${marker} Oversell`,
        phone: "0700123456",
        address: "Ntinda, Kampala",
        // First item is valid; second exceeds stock. Nothing should be saved.
        items: [
          { variantId: watchBrown42.id, quantity: 2 },
          { variantId: watchBlack42.id, quantity: 6 },
        ],
      },
      409,
      "Classic Leather Watch",
    );
    assert(message.includes("Only 5"), `error should mention available stock, got: ${message}`);

    const ordersAfter = await prisma.order.count();
    const itemsAfter = await prisma.orderItem.count();
    assert(ordersAfter === ordersBefore, "rejected order must not create an order");
    assert(itemsAfter === itemsBefore, "rejected order must not create order items");
    assert((await stockOf(watchBrown42.id)) === watchStockBefore, "first item stock must be unchanged after rollback");
    assert((await stockOf(watchBlack42.id)) === blackStockBefore, "second item stock must be unchanged");
    pass(
      "exceeding-stock rejection rolled back completely",
      `orders ${ordersBefore}->${ordersAfter}, stock watchBrown ${watchStockBefore}->${await stockOf(watchBrown42.id)}, watchBlack ${blackStockBefore}->${await stockOf(watchBlack42.id)}`,
    );
  }

  // --- 4. Out-of-stock variant rejected ---
  {
    const ordersBefore = await prisma.order.count();
    const itemsBefore = await prisma.orderItem.count();
    await expectOrderError(
      "out-of-stock variant rejected",
      {
        customerName: `${marker} OutOfStock`,
        phone: "0700123456",
        address: "Entebbe Road",
        items: [{ variantId: screenProtector.id, quantity: 1 }],
      },
      409,
      "Tempered Glass Screen Protector",
    );
    assert((await prisma.order.count()) === ordersBefore, "out-of-stock rejection must not create an order");
    assert((await prisma.orderItem.count()) === itemsBefore, "out-of-stock rejection must not create items");
    assert((await stockOf(screenProtector.id)) === screenProtector.stock, "out-of-stock variant stock must remain unchanged");
    pass("out-of-stock rejection left stock and orders unchanged", `orders=${ordersBefore} stock=0`);
  }

  // --- 5. Logged-in customer order linked to user, variant price used ---
  let orderA: { id: string; orderNumber: string } = { id: "", orderNumber: "" };
  {
    const watchStockBefore = await stockOf(watchBrown42.id);
    const chargerStockBefore = await stockOf(chargerBlack.id);
    const expectedTotal = chargerBlack.price * 1 + watchBrown42.price * 1;

    const { res, data } = await postOrder(
      {
        customerName: `${marker} Customer A`,
        phone: "+256 780 111 222",
        address: "Ntinda, Kampala",
        total: 1, // tampered
        items: [
          { variantId: chargerBlack.id, quantity: 1 },
          { variantId: watchBrown42.id, quantity: 1 },
        ],
      },
      customerA.cookie,
    );
    assert(res.status === 201, `logged-in order expected 201, got ${res.status}: ${JSON.stringify(data)}`);
    assert(data.total === expectedTotal, `total should use variant prices (${expectedTotal}), got ${data.total}`);
    orderA = { id: data.orderId, orderNumber: data.orderNumber };
    createdOrderIds.push(orderA.id);

    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderA.id },
      include: { items: true },
    });
    assert(order.userId === customerA.id, "logged-in order must be linked to customer A");
    assert(order.status === "PENDING" && order.paymentStatus === "UNPAID", "logged-in order statuses");
    assert(order.total === expectedTotal, "logged-in order DB total");
    assert(order.phone === "+256780111222", `+256 phone normalized, got ${order.phone}`);
    assert(order.note === null, "omitted note should be null");

    const chargerItem = order.items.find((item) => item.variantId === chargerBlack.id);
    const watchItem = order.items.find((item) => item.variantId === watchBrown42.id);
    assert(chargerItem && watchItem, "both logged-in order items exist");
    assert(chargerItem.priceAtPurchase === 42000, `variant price 42000 used, not base 40000 (got ${chargerItem.priceAtPurchase})`);
    assert(watchItem.priceAtPurchase === 85000, "watch priceAtPurchase 85000");
    assert((await stockOf(watchBrown42.id)) === watchStockBefore - 1, "watch stock decremented exactly 1");
    assert((await stockOf(chargerBlack.id)) === chargerStockBefore - 1, "charger stock decremented exactly 1");

    pass(
      "valid logged-in order linked to user with variant price",
      `userId=${order.userId} total=${order.total} (charger variant ${chargerItem.priceAtPurchase} vs base ${chargerBlack.price - 2000}) stocks watch ${watchStockBefore}->${watchStockBefore - 1}, charger ${chargerStockBefore}->${chargerStockBefore - 1}`,
    );
  }

  // --- 6. Customer B order + /account/orders privacy ---
  let orderB: { id: string; orderNumber: string } = { id: "", orderNumber: "" };
  {
    const toteStockBefore = await stockOf(toteBeige.id);
    const { res, data } = await postOrder(
      {
        customerName: `${marker} Customer B`,
        phone: "0700222333",
        address: "Entebbe Road, Kampala",
        items: [{ variantId: toteBeige.id, quantity: 1 }],
      },
      customerB.cookie,
    );
    assert(res.status === 201, `customer B order expected 201, got ${res.status}: ${JSON.stringify(data)}`);
    assert(data.total === 45000, `customer B total should be 45000, got ${data.total}`);
    orderB = { id: data.orderId, orderNumber: data.orderNumber };
    createdOrderIds.push(orderB.id);

    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderB.id } });
    assert(order.userId === customerB.id, "order B must be linked to customer B");
    assert((await stockOf(toteBeige.id)) === toteStockBefore - 1, "tote stock decremented exactly 1");
    pass("customer B order created", `userId=${order.userId} total=${order.total} tote stock ${toteStockBefore}->${toteStockBefore - 1}`);
  }

  {
    // Customer A must see only their own order on /account/orders.
    const resA = await getPage("/account/orders", customerA.cookie);
    const htmlA = await resA.text();
    assert(resA.status === 200, `customer A /account/orders expected 200, got ${resA.status}`);
    assert(htmlA.includes(orderA.orderNumber) && htmlA.includes(orderA.id), "customer A should see their own order");
    assert(htmlA.includes("Classic Leather Watch") && htmlA.includes("20W Fast Charger"), "customer A should see own items");
    assert(!htmlA.includes(orderB.orderNumber), "customer A must not see customer B order number");
    assert(!htmlA.includes(orderB.id), "customer A must not see customer B order id");
    assert(!htmlA.includes("Canvas Everyday Tote"), "customer A must not see customer B items");
    assert(!htmlA.includes(guestOrderNumber) && !htmlA.includes(guestOrderId), "customer A must not see guest orders");
    assert(!htmlA.includes(emailB), "customer A must not see customer B email");
    pass(
      "customer A /account/orders shows own orders only",
      `status=${resA.status} ownOrder=${orderA.orderNumber} B_order_hidden=true guest_order_hidden=true`,
    );

    // Customer B must see only their own order too.
    const resB = await getPage("/account/orders", customerB.cookie);
    const htmlB = await resB.text();
    assert(resB.status === 200, `customer B /account/orders expected 200, got ${resB.status}`);
    assert(htmlB.includes(orderB.orderNumber) && htmlB.includes(orderB.id), "customer B should see their own order");
    assert(htmlB.includes("Canvas Everyday Tote"), "customer B should see own item");
    assert(!htmlB.includes(orderA.orderNumber) && !htmlB.includes(orderA.id), "customer B must not see customer A order");
    assert(!htmlB.includes("Classic Leather Watch") && !htmlB.includes("20W Fast Charger"), "customer B must not see customer A items");
    assert(!htmlB.includes(guestOrderId), "customer B must not see guest order");
    pass("customer B /account/orders shows own orders only", `status=${resB.status} A_order_hidden=true`);

    // Logged-out visitors are redirected to login.
    const resAnon = await getPage("/account/orders");
    const locationAnon = resAnon.headers.get("location") ?? "";
    assert([302, 303, 307, 308].includes(resAnon.status), `anonymous /account/orders expected redirect, got ${resAnon.status}`);
    assert(
      locationAnon.includes("/login") && decodeURIComponent(locationAnon).includes("/account/orders"),
      `anonymous redirect should target /login?next=/account/orders, got ${locationAnon}`,
    );
    pass("anonymous /account/orders redirects to login", `-> ${resAnon.status} Location=${locationAnon}`);

    // A bogus cookie passes the optimistic proxy check, so the page itself must reject it.
    const resBogus = await getPage("/account/orders", "invalid-token");
    const locationBogus = resBogus.headers.get("location") ?? "";
    assert([302, 303, 307, 308].includes(resBogus.status), `bogus cookie /account/orders expected redirect, got ${resBogus.status}`);
    assert(
      locationBogus.includes("/login") && decodeURIComponent(locationBogus).includes("/account/orders"),
      `bogus cookie redirect should target /login?next=/account/orders, got ${locationBogus}`,
    );
    pass("invalid session cookie /account/orders redirects to login", `-> ${resBogus.status}`);
  }

  // --- 7. Page/UI smoke checks ---
  {
    const cartRes = await getPage("/cart");
    const cartHtml = await cartRes.text();
    assert(cartRes.status === 200, `/cart expected 200, got ${cartRes.status}`);
    assert(cartHtml.includes("Your cart") && cartHtml.includes("Shopping cart"), "/cart page heading should render");
    assert(cartHtml.includes('href="/cart"'), "header should include a cart link");
    pass("/cart page renders", `status=${cartRes.status}`);

    const checkoutRes = await getPage("/checkout");
    const checkoutHtml = await checkoutRes.text();
    assert(checkoutRes.status === 200, `/checkout expected 200, got ${checkoutRes.status}`);
    assert(checkoutHtml.includes("Checkout") && checkoutHtml.includes("Almost there"), "/checkout page should render");
    pass("/checkout page renders", `status=${checkoutRes.status}`);

    const inStockRes = await getPage("/product/classic-leather-watch");
    const inStockHtml = await inStockRes.text();
    const inStockButton = inStockHtml.match(/<button[^>]*>Add to Cart<\/button>/);
    assert(inStockRes.status === 200 && inStockButton, "in-stock product should render an Add to Cart button");
    assert(!inStockButton[0].includes("disabled="), "in-stock Add to Cart button must be enabled");
    pass("in-stock product Add to Cart button is enabled", `status=${inStockRes.status}`);

    const outOfStockRes = await getPage("/product/tempered-glass-screen-protector");
    const outOfStockHtml = await outOfStockRes.text();
    const outOfStockButton = outOfStockHtml.match(/<button[^>]*>Add to Cart<\/button>/);
    assert(outOfStockRes.status === 200 && outOfStockButton, "out-of-stock product should render an Add to Cart button");
    assert(outOfStockButton[0].includes("disabled="), "out-of-stock Add to Cart button must be disabled");
    pass("out-of-stock product Add to Cart button is disabled", `status=${outOfStockRes.status}`);

    const successRes = await getPage(`/order-success/${guestOrderId}`);
    const successHtml = await successRes.text();
    assert(successRes.status === 200, `/order-success/[id] expected 200, got ${successRes.status}`);
    assert(successHtml.includes(guestOrderId), "order success page should include the order id");
    assert(successHtml.includes("Thank you for your order"), "order success page heading should render");
    pass("/order-success/[id] page renders with order id", `status=${successRes.status} id=${guestOrderId}`);
  }

  // Extra DB verification of order ownership and counts before cleanup.
  {
    const aOrders = await prisma.order.findMany({ where: { userId: customerA.id }, select: { id: true } });
    const bOrders = await prisma.order.findMany({ where: { userId: customerB.id }, select: { id: true } });
    const guest = await prisma.order.findUniqueOrThrow({ where: { id: guestOrderId }, select: { userId: true } });
    assert(aOrders.length === 1 && aOrders[0].id === orderA.id, "customer A should own exactly their order");
    assert(bOrders.length === 1 && bOrders[0].id === orderB.id, "customer B should own exactly their order");
    assert(guest.userId === null, "guest order should remain unlinked");
    pass("DB ownership check", `A_orders=${aOrders.length} B_orders=${bOrders.length} guest.userId=null`);
  }
}

main()
  .then(() => {
    console.log("ALL ORDER TESTS PASSED");
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await cleanup();
    } catch (error) {
      console.error("CLEANUP FAILED:", error instanceof Error ? error.message : error);
      process.exitCode = 1;
    } finally {
      await prisma.$disconnect();
    }
  });
