import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { AdminError } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { UPDATABLE_ORDER_STATUSES, type UpdatableOrderStatus } from "@/lib/order-status";

const ALLOWED: Record<string, UpdatableOrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

function isUpdatable(v: unknown): v is UpdatableOrderStatus {
  return typeof v === "string" && (UPDATABLE_ORDER_STATUSES as readonly string[]).includes(v);
}

export async function POST(request: Request) {
  try {
    const admin = await requirePermission("order:update");
    const body = await readJsonObject(request);
    const orderIds = Array.isArray(body.orderIds) ? body.orderIds.filter((x): x is string => typeof x === "string") : [];
    const nextStatus = body.status;
    if (orderIds.length === 0) throw new AdminError("Select at least one order.", 400);
    if (orderIds.length > 100) throw new AdminError("Too many orders selected.", 400);
    if (!isUpdatable(nextStatus)) throw new AdminError("Invalid status.", 400);

    const results: { id: string; ok: boolean; error?: string; stockRestored?: boolean; discountUsageRestored?: boolean }[] = [];

    for (const id of orderIds) {
      try {
        await prisma.$transaction(async (tx) => {
          const order = await tx.order.findUnique({ where: { id }, include: { items: { select: { variantId: true, quantity: true } } } });
          if (!order) throw new Error("Order not found.");
          if (order.status === nextStatus) throw new Error("Order already has this status.");
          const allowed = ALLOWED[order.status] ?? [];
          if (!allowed.includes(nextStatus)) throw new Error(`Invalid transition ${order.status} -> ${nextStatus}.`);

          if (nextStatus === "CANCELLED") {
            const claimed = await tx.order.updateMany({ where: { id, status: { not: "CANCELLED" } }, data: { status: "CANCELLED" } });
            if (claimed.count !== 1) throw new Error("Order was already cancelled.");
            let stockRestored = false;
            let discountUsageRestored = false;
            for (const item of order.items) {
              if (item.variantId) {
                await tx.productVariant.updateMany({ where: { id: item.variantId }, data: { stock: { increment: item.quantity } } });
              }
            }
            stockRestored = true;
            if (order.discountId) {
              const restored = await tx.discount.updateMany({ where: { id: order.discountId, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
              discountUsageRestored = restored.count === 1;
            }
            await tx.orderStatusHistory.create({ data: { orderId: id, fromStatus: order.status, toStatus: "CANCELLED", changedById: admin.id, note: "Cancelled by admin (bulk)" } });
            results.push({ id, ok: true, stockRestored, discountUsageRestored });
            return;
          }

          await tx.order.update({ where: { id }, data: { status: nextStatus } });
          await tx.orderStatusHistory.create({ data: { orderId: id, fromStatus: order.status, toStatus: nextStatus, changedById: admin.id, note: "Status updated by admin (bulk)" } });
          results.push({ id, ok: true });
        }, { timeout: 30000 });
      } catch (e: any) {
        results.push({ id, ok: false, error: e?.message || "Failed." });
      }
    }

    const okCount = results.filter((r) => r.ok).length;
    const failCount = results.length - okCount;
    return NextResponse.json({ results, okCount, failCount });
  } catch (error) {
    return adminErrorResponse(error, "Bulk update orders error");
  }
}
