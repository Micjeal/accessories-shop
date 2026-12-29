export const DISCOUNT_CODE_MIN = 3;
export const DISCOUNT_CODE_MAX = 30;
export const DISCOUNT_CODE_PATTERN = /^[A-Z0-9_-]+$/;

export type DiscountTypeValue = "PERCENT" | "FIXED";

export type DiscountRecord = {
  id: string;
  code: string;
  description: string | null;
  type: DiscountTypeValue;
  value: number;
  minOrderTotal: number | null;
  maxDiscount: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
};

export type DiscountValidation =
  | { ok: true; discount: DiscountRecord; discountAmount: number; total: number; subtotal: number }
  | { ok: false; error: string; status: number };

export function normalizeDiscountCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toUpperCase();
  if (code.length < DISCOUNT_CODE_MIN || code.length > DISCOUNT_CODE_MAX) return null;
  if (!DISCOUNT_CODE_PATTERN.test(code)) return null;
  return code;
}

export function computeDiscountAmount(discount: DiscountRecord, subtotal: number): number {
  if (subtotal <= 0) return 0;
  let amount = 0;
  if (discount.type === "PERCENT") {
    amount = Math.floor((subtotal * discount.value) / 100);
    if (discount.maxDiscount != null) {
      amount = Math.min(amount, discount.maxDiscount);
    }
  } else {
    amount = discount.value;
  }
  if (amount < 0) amount = 0;
  if (amount > subtotal) amount = subtotal;
  return amount;
}

/**
 * Validates a discount against the current DB record and a server-computed subtotal.
 * Messages are user-friendly; invalid/unknown codes are handled by caller as generic.
 */
export function validateDiscountForSubtotal(
  discount: DiscountRecord,
  subtotal: number,
  now: Date = new Date(),
): DiscountValidation {
  if (!discount.isActive) {
    return { ok: false, error: "This discount code is not available.", status: 400 };
  }
  if (discount.startsAt && now < discount.startsAt) {
    return { ok: false, error: "This discount code is not active yet.", status: 400 };
  }
  if (discount.endsAt && now > discount.endsAt) {
    return { ok: false, error: "This discount code has expired.", status: 400 };
  }
  if (discount.usageLimit != null && discount.usedCount >= discount.usageLimit) {
    return { ok: false, error: "This discount code has reached its usage limit.", status: 400 };
  }
  if (discount.minOrderTotal != null && subtotal < discount.minOrderTotal) {
    return {
      ok: false,
      error: `This discount requires a minimum order of UGX ${discount.minOrderTotal.toLocaleString("en-UG")}.`,
      status: 400,
    };
  }

  const discountAmount = computeDiscountAmount(discount, subtotal);
  const total = Math.max(subtotal - discountAmount, 0);
  return { ok: true, discount, discountAmount, total, subtotal };
}

export function formatDiscountValue(type: DiscountTypeValue, value: number): string {
  if (type === "PERCENT") return `${value}%`;
  return `UGX ${value.toLocaleString("en-UG")}`;
}
