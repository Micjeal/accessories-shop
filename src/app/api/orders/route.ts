import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeUgandaPhone } from "@/lib/phone";
import {
  computeDiscountAmount,
  normalizeDiscountCode,
  validateDiscountForSubtotal,
  type DiscountRecord,
} from "@/lib/discounts";
import { computeDeliveryFee, getStoreSettings } from "@/lib/settings";

const MAX_ITEMS = 50;
const MAX_QUANTITY = 99;

class OrderError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "OrderError";
    this.status = status;
  }
}

type OrderItemInput = {
  variantId: string;
  quantity: number;
};

function parseOrderItems(raw: unknown): OrderItemInput[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new OrderError("Your order must contain at least one item", 400);
  }
  if (raw.length > MAX_ITEMS) {
    throw new OrderError(`An order can contain at most ${MAX_ITEMS} items`, 400);
  }

  const seen = new Set<string>();
  return raw.map((entry, index) => {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new OrderError(`Item ${index + 1} is invalid`, 400);
    }
    const { variantId, quantity } = entry as Record<string, unknown>;

    if (typeof variantId !== "string" || variantId.trim().length === 0) {
      throw new OrderError(`Item ${index + 1} is missing a product variant`, 400);
    }
    const id = variantId.trim();

    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_QUANTITY
    ) {
      throw new OrderError(
        `Item ${index + 1} has an invalid quantity. Quantities must be whole numbers from 1 to ${MAX_QUANTITY}.`,
        400,
      );
    }

    if (seen.has(id)) {
      throw new OrderError(
        "Duplicate items are not allowed. Each product variant can appear only once in an order.",
        400,
      );
    }
    seen.add(id);

    return { variantId: id, quantity };
  });
}

function createOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomPart = randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  return `ORD-${datePart}-${randomPart}`;
}

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    // Only these fields are read. Any price, subtotal, total, discountAmount, or status
    // sent by the client is ignored; all amounts are computed from the database below.
    const record = body as Record<string, unknown>;

    const customerName = typeof record.customerName === "string" ? record.customerName.trim() : "";
    if (!customerName) {
      throw new OrderError("Customer name is required", 400);
    }
    if (customerName.length > 100) {
      throw new OrderError("Customer name must be at most 100 characters", 400);
    }

    const address = typeof record.address === "string" ? record.address.trim() : "";
    if (!address) {
      throw new OrderError("Delivery address is required", 400);
    }
    if (address.length > 300) {
      throw new OrderError("Delivery address must be at most 300 characters", 400);
    }

    if (typeof record.phone !== "string") {
      throw new OrderError("Phone number is required", 400);
    }
    const phone = normalizeUgandaPhone(record.phone);
    if (!phone) {
      throw new OrderError(
        "Enter a valid Ugandan phone number, e.g. 0700 123 456 or +256 700 123 456",
        400,
      );
    }

    let note: string | null = null;
    if (record.note !== undefined && record.note !== null) {
      if (typeof record.note !== "string") {
        throw new OrderError("Order note must be text", 400);
      }
      const trimmedNote = record.note.trim();
      if (trimmedNote.length > 500) {
        throw new OrderError("Order note must be at most 500 characters", 400);
      }
      note = trimmedNote.length > 0 ? trimmedNote : null;
    }

    // Optional discount code: normalized server-side. Client-sent amounts are ignored.
    let discountCode: string | null = null;
    if (record.discountCode !== undefined && record.discountCode !== null && record.discountCode !== "") {
      discountCode = normalizeDiscountCode(record.discountCode);
      if (!discountCode) {
        throw new OrderError("This discount code could not be applied.", 400);
      }
    }

    // Payment method / transaction (mobile money)
    let paymentMethod: "COD" | "MTN_MOMO" | "AIRTEL_MONEY" | null = null;
    if (record.paymentMethod !== undefined && record.paymentMethod !== null && record.paymentMethod !== "") {
      if (record.paymentMethod === "COD" || record.paymentMethod === "MTN_MOMO" || record.paymentMethod === "AIRTEL_MONEY") paymentMethod = record.paymentMethod;
      else throw new OrderError("Invalid payment method.", 400);
    }
    let transactionId: string | null = null;
    if (record.transactionId !== undefined && record.transactionId !== null && record.transactionId !== "") {
      if (typeof record.transactionId !== "string") throw new OrderError("Transaction ID must be text.", 400);
      const tid = record.transactionId.trim();
      if (tid.length < 3 || tid.length > 80) throw new OrderError("Transaction ID must be 3-80 characters.", 400);
      transactionId = tid;
    }
    if ((paymentMethod === "MTN_MOMO" || paymentMethod === "AIRTEL_MONEY") && !transactionId) {
      throw new OrderError("Transaction ID is required for Mobile Money payments.", 400);
    }

    // Delivery zone (optional): server computes fee from settings; client fee/total ignored.
    let deliveryZone: "KAMPALA" | "UPCOUNTRY" | null = null;
    if (record.deliveryZone !== undefined && record.deliveryZone !== null && record.deliveryZone !== "") {
      if (record.deliveryZone === "KAMPALA" || record.deliveryZone === "UPCOUNTRY") {
        deliveryZone = record.deliveryZone;
      } else {
        throw new OrderError("Invalid delivery zone.", 400);
      }
    }

    const items = parseOrderItems(record.items);

    // Guests get userId = null; logged-in users get their order linked to their account.
    const user = await getCurrentUser();

    const result = await prisma.$transaction(async (tx) => {
      const variants = await tx.productVariant.findMany({
        where: { id: { in: items.map((item) => item.variantId) } },
        select: {
          id: true,
          color: true,
          size: true,
          price: true,
          stock: true,
          isActive: true,
          product: {
            select: { id: true, name: true, isActive: true },
          },
        },
      });
      const variantById = new Map(variants.map((variant) => [variant.id, variant]));

      if (items.some((item) => !variantById.has(item.variantId))) {
        throw new OrderError(
          "One or more items in your cart are no longer available. Please review your cart and try again.",
          409,
        );
      }

      const lines = items.map((item) => {
        const variant = variantById.get(item.variantId)!;
        const variantLabel = `${variant.color} / ${variant.size}`;

        if (!variant.product.isActive || !variant.isActive) {
          throw new OrderError(
            `"${variant.product.name}" (${variantLabel}) is no longer available.`,
            409,
          );
        }
        if (variant.stock <= 0) {
          throw new OrderError(
            `"${variant.product.name}" (${variantLabel}) is out of stock.`,
            409,
          );
        }
        if (variant.stock < item.quantity) {
          throw new OrderError(
            `Only ${variant.stock} of "${variant.product.name}" (${variantLabel}) left in stock.`,
            409,
          );
        }

        return {
          variant,
          quantity: item.quantity,
          variantLabel,
          lineTotal: variant.price * item.quantity,
        };
      });

      const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);

      // Discount is re-validated inside this transaction from DB state.
      let appliedDiscount: DiscountRecord | null = null;
      let discountAmount = 0;
      if (discountCode) {
        const discount = (await tx.discount.findUnique({ where: { code: discountCode } })) as DiscountRecord | null;
        if (!discount) {
          throw new OrderError("This discount code could not be applied.", 400);
        }
        const validated = validateDiscountForSubtotal(discount, subtotal);
        if (!validated.ok) {
          throw new OrderError(validated.error, validated.status);
        }
        appliedDiscount = discount;
        discountAmount = validated.discountAmount;
      }

      const settings = await getStoreSettings();
      const { deliveryFee, deliveryZone: resolvedZone } = computeDeliveryFee(settings, Math.max(subtotal - discountAmount, 0), deliveryZone);
      const total = Math.max(subtotal - discountAmount, 0) + deliveryFee;
      const paymentStatus = (paymentMethod === "MTN_MOMO" || paymentMethod === "AIRTEL_MONEY") ? "PENDING_VERIFICATION" : "UNPAID";

      // If a usage limit exists, atomically claim one use before creating the order.
      if (appliedDiscount) {
        const usageWhere =
          appliedDiscount.usageLimit == null
            ? { id: appliedDiscount.id, isActive: true }
            : { id: appliedDiscount.id, isActive: true, usedCount: { lt: appliedDiscount.usageLimit } };

        const claimed = await tx.discount.updateMany({
          where: usageWhere,
          data: { usedCount: { increment: 1 } },
        });
        if (claimed.count !== 1) {
          throw new OrderError("This discount code is no longer available.", 409);
        }
      }

      const order = await tx.order.create({
        data: {
          orderNumber: createOrderNumber(),
          userId: user?.id ?? null,
          customerName,
          phone,
          address,
          note,
          subtotal,
          shippingFee: 0,
          deliveryFee,
          deliveryZone: resolvedZone,
          discountId: appliedDiscount?.id ?? null,
          discountCode: appliedDiscount?.code ?? null,
          discountAmount,
          total,
          status: "PENDING",
          paymentStatus,
          paymentMethod,
          transactionId,
        },
        select: {
          id: true,
          orderNumber: true,
          subtotal: true,
          discountCode: true,
          discountAmount: true,
          deliveryFee: true,
          deliveryZone: true,
          total: true,
          status: true,
          paymentStatus: true,
          paymentMethod: true,
          transactionId: true,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: null,
          toStatus: "PENDING",
          changedById: user?.id ?? null,
          note: "Order placed",
        },
      });

      if (appliedDiscount) {
        await tx.discountRedemption.create({
          data: {
            discountId: appliedDiscount.id,
            orderId: order.id,
            userId: user?.id ?? null,
            amountSaved: discountAmount,
          },
        });
      }

      await tx.orderItem.createMany({
        data: lines.map((line) => ({
          orderId: order.id,
          productId: line.variant.product.id,
          variantId: line.variant.id,
          productName: line.variant.product.name,
          variantLabel: line.variantLabel,
          priceAtPurchase: line.variant.price,
          quantity: line.quantity,
          lineTotal: line.lineTotal,
        })),
      });

      for (const line of lines) {
        // Guarded decrement prevents overselling if another order takes the
        // last units between the stock check above and this update.
        const updated = await tx.productVariant.updateMany({
          where: {
            id: line.variant.id,
            isActive: true,
            stock: { gte: line.quantity },
          },
          data: { stock: { decrement: line.quantity } },
        });
        if (updated.count !== 1) {
          throw new OrderError(
            `"${line.variant.product.name}" (${line.variantLabel}) no longer has enough stock. Please review your cart and try again.`,
            409,
          );
        }
      }

      return { order, lines };
    }, { timeout: 30000 });

    return NextResponse.json(
      {
        orderId: result.order.id,
        orderNumber: result.order.orderNumber,
        subtotal: result.order.subtotal,
        discountCode: result.order.discountCode,
        discountAmount: result.order.discountAmount,
        deliveryFee: result.order.deliveryFee,
        deliveryZone: result.order.deliveryZone,
        total: result.order.total,
        status: result.order.status,
        paymentStatus: result.order.paymentStatus,
        paymentMethod: result.order.paymentMethod,
        transactionId: result.order.transactionId,
        items: result.lines.map((line) => ({
          productName: line.variant.product.name,
          variantLabel: line.variantLabel,
          unitPrice: line.variant.price,
          quantity: line.quantity,
          lineTotal: line.lineTotal,
        })),
      },
      { status: 201 },
    );
  } catch (error: any) {
    if (error instanceof OrderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const code = error?.code ?? error?.cause?.code;
    const target = String(error?.meta?.target ?? error?.cause?.meta?.target ?? "");
    const msg = String(error?.message ?? "");
    if (code === "P2002" && (target.includes("transactionId") || target.toLowerCase().includes("transaction") || msg.includes("transactionId") || msg.includes("Order_transactionId_key"))) {
      return NextResponse.json({ error: "This transaction ID has already been used." }, { status: 409 });
    }
    console.error("Create order error:", error);
    return NextResponse.json(
      { error: "Could not place your order. Please try again." },
      { status: 500 },
    );
  }
}
