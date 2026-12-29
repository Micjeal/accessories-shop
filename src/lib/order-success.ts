export type OrderSuccessItem = {
  productName: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
};

export type OrderSuccessSnapshot = {
  orderId: string;
  orderNumber?: string;
  subtotal?: number;
  discountCode?: string | null;
  discountAmount?: number;
  total: number;
  status: "PENDING";
  paymentStatus: "UNPAID";
  items: OrderSuccessItem[];
  createdAt?: string;
};

/**
 * The order-success page reads this snapshot from sessionStorage instead of
 * fetching the order by id from the database. That way the URL alone can never
 * expose another customer's order details.
 */
export function orderSuccessStorageKey(orderId: string): string {
  return `accessories-shop:order-success:${orderId}`;
}

export function saveOrderSuccessSnapshot(snapshot: OrderSuccessSnapshot): void {
  try {
    window.sessionStorage.setItem(
      orderSuccessStorageKey(snapshot.orderId),
      JSON.stringify(snapshot),
    );
  } catch {
    // If sessionStorage is unavailable the success page still shows the order id.
  }
}

function isValidSuccessItem(value: unknown): value is OrderSuccessItem {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.productName === "string" &&
    typeof item.variantLabel === "string" &&
    typeof item.unitPrice === "number" &&
    Number.isFinite(item.unitPrice) &&
    item.unitPrice >= 0 &&
    typeof item.quantity === "number" &&
    Number.isInteger(item.quantity) &&
    item.quantity >= 1 &&
    typeof item.lineTotal === "number" &&
    Number.isFinite(item.lineTotal) &&
    item.lineTotal >= 0
  );
}

export function readOrderSuccessSnapshot(orderId: string): OrderSuccessSnapshot | null {
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(orderSuccessStorageKey(orderId));
  } catch {
    return null;
  }
  if (!raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;

  const data = parsed as Record<string, unknown>;
  if (
    data.orderId !== orderId ||
    typeof data.total !== "number" ||
    !Number.isFinite(data.total) ||
    data.total < 0 ||
    data.status !== "PENDING" ||
    data.paymentStatus !== "UNPAID" ||
    !Array.isArray(data.items) ||
    !data.items.every(isValidSuccessItem)
  ) {
    return null;
  }

  return {
    orderId,
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : undefined,
    subtotal:
      typeof data.subtotal === "number" && Number.isFinite(data.subtotal) && data.subtotal >= 0
        ? data.subtotal
        : undefined,
    discountCode:
      typeof data.discountCode === "string"
        ? data.discountCode
        : data.discountCode === null
          ? null
          : undefined,
    discountAmount:
      typeof data.discountAmount === "number" &&
      Number.isFinite(data.discountAmount) &&
      data.discountAmount >= 0
        ? data.discountAmount
        : undefined,
    total: data.total,
    status: "PENDING",
    paymentStatus: "UNPAID",
    items: data.items,
    createdAt: typeof data.createdAt === "string" ? data.createdAt : undefined,
  };
}
