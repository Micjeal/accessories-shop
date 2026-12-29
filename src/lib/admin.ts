import { randomBytes } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Error with an HTTP status used by admin services/routes.
 * Auth failures use AuthError from "@/lib/auth".
 */
export class AdminError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AdminError";
    this.status = status;
  }
}

/** Turns arbitrary text into a URL-safe slug. May return "" for symbol-only input. */
export function slugify(value: string): string {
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

/**
 * Generates a slug from the product name, appending -2, -3, ... until unique.
 * Runs inside the caller's transaction so it sees the same snapshot as the write.
 */
export async function generateUniqueSlug(
  tx: Prisma.TransactionClient,
  name: string,
  excludeProductId?: string,
): Promise<string> {
  const base = (slugify(name) || "product").slice(0, 70).replace(/-+$/g, "") || "product";

  for (let suffix = 1; suffix <= 1000; suffix++) {
    const candidate = suffix === 1 ? base : `${base}-${suffix}`;
    const existing = await tx.product.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing || existing.id === excludeProductId) {
      return candidate;
    }
  }

  throw new AdminError("Could not generate a unique product slug. Please enter one manually.", 409);
}

function skuToken(value: string, length = 3): string {
  const cleaned = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return cleaned.slice(0, length) || "X";
}

/**
 * Generates a readable, unique SKU when the admin leaves the SKU field blank.
 * Format: <product token>-<color token>-<size token>-<random 4 hex>.
 */
export async function generateUniqueSku(
  tx: Prisma.TransactionClient,
  input: { productName: string; color: string; size: string },
): Promise<string> {
  const productToken = skuToken(input.productName, 3);
  const colorToken = skuToken(input.color, 3);
  const sizeToken = skuToken(input.size, 3);

  for (let attempt = 0; attempt < 30; attempt++) {
    const random = randomBytes(2).toString("hex").toUpperCase();
    const sku = `${productToken}-${colorToken}-${sizeToken}-${random}`;
    const existing = await tx.productVariant.findUnique({
      where: { sku },
      select: { id: true },
    });
    if (!existing) return sku;
  }

  throw new AdminError("Could not generate a unique SKU. Please enter one manually.", 409);
}

/** Short human-friendly display of a cuid order id (last 8 characters). */
export function shortOrderId(id: string): string {
  return id.length <= 8 ? id : id.slice(-8);
}

const adminDateFormatter = new Intl.DateTimeFormat("en-UG", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Kampala",
});

export function formatAdminDateTime(date: Date): string {
  return adminDateFormatter.format(date);
}

const adminDateOnlyFormatter = new Intl.DateTimeFormat("en-UG", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Kampala",
});

/** Date-only display like "28 Dec 2026" (dashboard recent-orders table). */
export function formatAdminDate(date: Date): string {
  return adminDateOnlyFormatter.format(date);
}
