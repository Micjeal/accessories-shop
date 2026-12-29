import { AdminError } from "@/lib/admin";
import {
  DISCOUNT_CODE_MAX,
  DISCOUNT_CODE_MIN,
  normalizeDiscountCode,
  type DiscountTypeValue,
} from "@/lib/discounts";

function parseDescription(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new AdminError("Description must be text.", 400);
  const v = value.trim();
  if (v.length > 200) throw new AdminError("Description must be 200 characters or less.", 400);
  return v || null;
}

function parseType(value: unknown): DiscountTypeValue {
  if (value === "PERCENT" || value === "FIXED") return value;
  throw new AdminError("Discount type must be PERCENT or FIXED.", 400);
}

function parseIntField(
  value: unknown,
  field: string,
  opts: { min?: number; max?: number; required?: boolean; allowNull?: boolean } = {},
): number | null {
  if (value === undefined || value === null || value === "") {
    if (opts.allowNull) return null;
    if (opts.required) throw new AdminError(`${field} is required.`, 400);
    return null;
  }
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new AdminError(`${field} must be a whole number.`, 400);
  }
  if (opts.min !== undefined && value < opts.min) {
    throw new AdminError(`${field} must be at least ${opts.min}.`, 400);
  }
  if (opts.max !== undefined && value > opts.max) {
    throw new AdminError(`${field} must be at most ${opts.max}.`, 400);
  }
  return value;
}

function parseDateField(value: unknown, field: string): Date | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new AdminError(`${field} must be a date/time string.`, 400);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new AdminError(`${field} is not a valid date/time.`, 400);
  return d;
}

export function parseDiscountInput(body: Record<string, unknown>) {
  const code = normalizeDiscountCode(body.code);
  if (!code) {
    throw new AdminError(
      `Code is required and must be ${DISCOUNT_CODE_MIN}-${DISCOUNT_CODE_MAX} characters using A-Z, 0-9, _ or -.`,
      400,
    );
  }

  const type = parseType(body.type);
  const rawValue = parseIntField(body.value, "Value", { required: true, min: 1 });
  const value = rawValue as number;

  if (type === "PERCENT" && (value < 1 || value > 90)) {
    throw new AdminError("Percentage discount value must be between 1 and 90.", 400);
  }
  if (type === "FIXED" && value <= 0) {
    throw new AdminError("Fixed discount value must be greater than 0.", 400);
  }

  const minOrderTotal = parseIntField(body.minOrderTotal, "Minimum order total", { allowNull: true, min: 0 });
  const maxDiscountRaw = parseIntField(body.maxDiscount, "Max discount", { allowNull: true, min: 1 });
  if (type === "FIXED" && maxDiscountRaw != null) {
    throw new AdminError("Max discount cap only applies to percentage discounts.", 400);
  }
  const maxDiscount = type === "PERCENT" ? maxDiscountRaw : null;

  const startsAt = parseDateField(body.startsAt, "Start date");
  const endsAt = parseDateField(body.endsAt, "End date");
  if (startsAt && endsAt && endsAt <= startsAt) {
    throw new AdminError("End date must be after the start date.", 400);
  }

  const usageLimit = parseIntField(body.usageLimit, "Usage limit", { allowNull: true, min: 1 });
  const isActive = typeof body.isActive === "boolean" ? body.isActive : true;
  const description = parseDescription(body.description);

  return { code, description, type, value, minOrderTotal, maxDiscount, startsAt, endsAt, usageLimit, isActive };
}
