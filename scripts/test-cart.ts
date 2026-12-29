import {
  MAX_CART_QUANTITY,
  addItemToList,
  calculateTotalItems,
  calculateTotalPrice,
  clampCartQuantity,
  parseStoredCart,
  updateItemQuantity,
  type CartItem,
} from "../src/lib/cart";
import { normalizeUgandaPhone } from "../src/lib/phone";
import {
  orderSuccessStorageKey,
  readOrderSuccessSnapshot,
  saveOrderSuccessSnapshot,
  type OrderSuccessSnapshot,
} from "../src/lib/order-success";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

function test(name: string, fn: () => void) {
  fn();
  console.log(`PASS ${name}`);
}

const watchBase = {
  variantId: "v-watch-brown-42",
  productId: "p-watch",
  productName: "Classic Leather Watch",
  variantLabel: "Brown / 42mm",
  price: 85000,
  imageUrl: "https://placehold.co/600x600?text=Watch",
};

// --- pure cart helper tests ---
test("parseStoredCart handles null, corrupted JSON and non-arrays", () => {
  assert(parseStoredCart(null).length === 0, "null should be empty");
  assert(parseStoredCart("").length === 0, "empty string should be empty");
  assert(parseStoredCart("{not valid json").length === 0, "corrupted JSON should be empty");
  assert(parseStoredCart('{"items":[]}').length === 0, "object should be rejected");
  assert(parseStoredCart("42").length === 0, "number should be rejected");
});

test("parseStoredCart keeps valid entries, drops malformed ones and merges duplicates", () => {
  const raw = JSON.stringify([
    { ...watchBase, quantity: 2 },
    { ...watchBase, quantity: 3 },
    { ...watchBase, variantId: "", quantity: 1 },
    { ...watchBase, variantId: "v-bad-price", price: -5, quantity: 1 },
    { ...watchBase, variantId: "v-bad-qty", quantity: 0 },
    { ...watchBase, variantId: "v-fraction", quantity: 1.5 },
    "garbage",
    null,
  ]);
  const parsed = parseStoredCart(raw);
  assert(parsed.length === 1, "only the valid variant should remain");
  assert(parsed[0].variantId === watchBase.variantId, "variantId preserved");
  assert(parsed[0].quantity === 5, "duplicate quantities merged (2 + 3)");
});

test("addItemToList adds new items and merges quantities for the same variant", () => {
  let items: CartItem[] = [];
  items = addItemToList(items, { ...watchBase, quantity: 2 });
  assert(items.length === 1 && items[0].quantity === 2, "new item added with quantity 2");

  const sunglasses = {
    variantId: "v-sun",
    productId: "p-sun",
    productName: "Retro Round Sunglasses",
    variantLabel: "Black / One Size",
    price: 35000,
    imageUrl: "https://placehold.co/600x600?text=Sunglasses",
  };
  items = addItemToList(items, { ...sunglasses, quantity: 1 });
  assert(items.length === 2, "second distinct variant appended");

  items = addItemToList(items, { ...watchBase, quantity: 4 });
  assert(items.length === 2, "same variant is not duplicated");
  assert(items[0].quantity === 6, "same variant quantities merged to 6");
});

test("quantities are clamped to 1..99", () => {
  assert(clampCartQuantity(0) === 1, "0 clamps to 1");
  assert(clampCartQuantity(-10) === 1, "negative clamps to 1");
  assert(clampCartQuantity(3.9) === 3, "fraction truncates");
  assert(clampCartQuantity(500) === MAX_CART_QUANTITY, "large value clamps to 99");
  assert(clampCartQuantity(Number.NaN) === 1, "NaN falls back to 1");

  let items = addItemToList([], { ...watchBase, quantity: 60 });
  items = addItemToList(items, { ...watchBase, quantity: 60 });
  assert(items[0].quantity === 99, "merged quantity capped at 99");
});

test("updateItemQuantity updates, clamps and removes when below 1", () => {
  let items = addItemToList([], { ...watchBase, quantity: 2 });
  items = updateItemQuantity(items, watchBase.variantId, 5);
  assert(items[0].quantity === 5, "quantity updated to 5");
  items = updateItemQuantity(items, watchBase.variantId, 1000);
  assert(items[0].quantity === 99, "update clamped to 99");
  items = updateItemQuantity(items, watchBase.variantId, 0);
  assert(items.length === 0, "quantity 0 removes the item");
});

test("totals sum quantities and price * quantity", () => {
  let items = addItemToList([], { ...watchBase, quantity: 2 });
  items = addItemToList(items, {
    variantId: "v-charger",
    productId: "p-charger",
    productName: "20W Fast Charger",
    variantLabel: "Black / UK Plug",
    price: 42000,
    imageUrl: "https://placehold.co/600x600?text=Charger",
    quantity: 3,
  });
  assert(calculateTotalItems(items) === 5, "totalItems = 5");
  assert(calculateTotalPrice(items) === 2 * 85000 + 3 * 42000, "totalPrice = 296,000");
});

// --- Uganda phone validation ---
test("normalizeUgandaPhone accepts 07... and +256... formats", () => {
  assert(normalizeUgandaPhone("0700123456") === "+256700123456", "local format accepted");
  assert(normalizeUgandaPhone("0700 123 456") === "+256700123456", "spaces accepted");
  assert(normalizeUgandaPhone("+256700123456") === "+256700123456", "+256 format accepted");
  assert(normalizeUgandaPhone("+256 700 123 456") === "+256700123456", "+256 spaces accepted");
  assert(normalizeUgandaPhone("+256-700-123-456") === "+256700123456", "hyphens accepted");
  assert(normalizeUgandaPhone("0800123456") === null, "0800 rejected");
  assert(normalizeUgandaPhone("07001234567") === null, "too long rejected");
  assert(normalizeUgandaPhone("070012345") === null, "too short rejected");
  assert(normalizeUgandaPhone("+254700123456") === null, "wrong country code rejected");
  assert(normalizeUgandaPhone("hello") === null, "non-numeric rejected");
  assert(normalizeUgandaPhone("") === null, "empty rejected");
});

// --- order success snapshot (sessionStorage) ---
test("order success snapshot round-trips and rejects corrupted data", () => {
  const storage = new Map<string, string>();
  (globalThis as unknown as { window: unknown }).window = {
    sessionStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    },
  };

  const snapshot: OrderSuccessSnapshot = {
    orderId: "order-123",
    orderNumber: "ORD-20261229-ABCDEF12",
    total: 127000,
    status: "PENDING",
    paymentStatus: "UNPAID",
    items: [
      {
        productName: "Classic Leather Watch",
        variantLabel: "Brown / 42mm",
        unitPrice: 85000,
        quantity: 1,
        lineTotal: 85000,
      },
    ],
  };

  saveOrderSuccessSnapshot(snapshot);
  const restored = readOrderSuccessSnapshot("order-123");
  assert(restored !== null, "snapshot should be readable");
  assert(restored.total === 127000 && restored.status === "PENDING", "fields preserved");
  assert(restored.items.length === 1, "items preserved");
  assert(readOrderSuccessSnapshot("other-order") === null, "different order id returns null");

  storage.set(orderSuccessStorageKey("order-123"), "{corrupted");
  assert(readOrderSuccessSnapshot("order-123") === null, "corrupted JSON returns null");

  storage.set(
    orderSuccessStorageKey("order-123"),
    JSON.stringify({ ...snapshot, status: "PAID" }),
  );
  assert(readOrderSuccessSnapshot("order-123") === null, "non-PENDING status rejected");
});

console.log("ALL CART TESTS PASSED");
