import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  normalizeDiscountCode,
  validateDiscountForSubtotal,
  type DiscountRecord,
} from "@/lib/discounts";

const MAX_ITEMS = 50;
const MAX_QUANTITY = 99;

// Best-effort in-memory rate limit (per server instance).
const hits = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;

function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || entry.resetAt <= now) {
    hits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX;
}

type ItemInput = { variantId: string; quantity: number };

function parseItems(raw: unknown): ItemInput[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_ITEMS) {
    return [];
  }
  const seen = new Set<string>();
  const items: ItemInput[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return [];
    const { variantId, quantity } = entry as Record<string, unknown>;
    if (typeof variantId !== "string" || !variantId.trim()) return [];
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return [];
    const id = variantId.trim();
    if (seen.has(id)) return [];
    seen.add(id);
    items.push({ variantId: id, quantity });
  }
  return items;
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: "Too many attempts. Please wait a moment and try again." },
        { status: 429 },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    const record = body as Record<string, unknown>;

    const code = normalizeDiscountCode(record.code);
    if (!code) {
      return NextResponse.json({ error: "This discount code could not be applied." }, { status: 400 });
    }

    const items = parseItems(record.items);
    if (items.length === 0) {
      return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
    }

    const variants = await prisma.productVariant.findMany({
      where: { id: { in: items.map((i) => i.variantId) } },
      select: { id: true, price: true, isActive: true, product: { select: { isActive: true } } },
    });
    const byId = new Map(variants.map((v) => [v.id, v]));

    let subtotal = 0;
    for (const item of items) {
      const v = byId.get(item.variantId);
      if (!v || !v.isActive || !v.product.isActive) {
        return NextResponse.json(
          { error: "Some cart items are unavailable. Please review your cart." },
          { status: 409 },
        );
      }
      subtotal += v.price * item.quantity;
    }

    const discount = (await prisma.discount.findUnique({
      where: { code },
    })) as DiscountRecord | null;

    if (!discount) {
      return NextResponse.json({ error: "This discount code could not be applied." }, { status: 400 });
    }

    const result = validateDiscountForSubtotal(discount, subtotal);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      ok: true,
      code: discount.code,
      description: discount.description,
      type: discount.type,
      value: discount.value,
      subtotal,
      discountAmount: result.discountAmount,
      total: result.total,
    });
  } catch (error) {
    console.error("Discount validate error:", error);
    return NextResponse.json({ error: "Could not validate discount code." }, { status: 500 });
  }
}
