import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { AdminError } from "@/lib/admin";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { prisma } from "@/lib/db";
import {
  PAYMENT_STATUSES,
  UPDATABLE_ORDER_STATUSES,
  type PaymentStatusValue,
  type UpdatableOrderStatus,
} from "@/lib/order-status";

type RouteParams = { params: Promise<{ id: string }> };

function isUpdatableOrderStatus(value: unknown): value is UpdatableOrderStatus {
  return (
    typeof value === "string" &&
    (UPDATABLE_ORDER_STATUSES as readonly string[]).includes(value)
  );
}

function isPaymentStatus(value: unknown): value is PaymentStatusValue {
  return (
    typeof value === "string" && (PAYMENT_STATUSES as readonly string[]).includes(value)
  );
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const admin = await requirePermission("order:update");
    const { id } = await params;
    const body = await readJsonObject(request);

    const hasStatus = "status" in body && body.status !== undefined;
    const hasPayment = "paymentStatus" in body && body.paymentStatus !== undefined;

    if (!hasStatus && !hasPayment) {
      throw new AdminError("Provide a status or paymentStatus to update", 400);
    }

    let nextStatus: UpdatableOrderStatus | undefined;
    if (hasStatus) {
      if (!isUpdatableOrderStatus(body.status)) {
        throw new AdminError(
          `Invalid status. Allowed values: ${UPDATABLE_ORDER_STATUSES.join(", ")}.`,
          400,
        );
      }
      nextStatus = body.status;
    }

    let nextPaymentStatus: PaymentStatusValue | undefined;
    if (hasPayment) {
      if (!isPaymentStatus(body.paymentStatus)) {
        throw new AdminError(
          `Invalid paymentStatus. Allowed values: ${PAYMENT_STATUSES.join(", ")}.`,
          400,
        );
      }
      nextPaymentStatus = body.paymentStatus;
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findUnique({
          where: { id },
          include: {
            items: { select: { variantId: true, quantity: true } },
          },
        });
        if (!order) {
          throw new AdminError("Order not found", 404);
        }

        const targetStatus = nextStatus ?? order.status;
        const targetPayment = nextPaymentStatus ?? order.paymentStatus;

        if (order.status === "CANCELLED" && targetStatus !== "CANCELLED") {
          throw new AdminError(
            "A cancelled order cannot be reopened. Its stock has already been restored.",
            400,
          );
        }

        let stockRestored = false;
        let discountUsageRestored = false;
        let statusChanged = false;

        if (nextStatus === "CANCELLED" && order.status !== "CANCELLED") {
          // Guarded transition: only the transaction that actually flips the
          // order from non-CANCELLED to CANCELLED restores stock, so repeated
          // or concurrent cancel requests never restore twice.
          const claimed = await tx.order.updateMany({
            where: { id, status: { not: "CANCELLED" } },
            data: { status: "CANCELLED", paymentStatus: targetPayment },
          });

          if (claimed.count === 1) {
            statusChanged = true;
            for (const item of order.items) {
              if (item.variantId) {
                await tx.productVariant.updateMany({
                  where: { id: item.variantId },
                  data: { stock: { increment: item.quantity } },
                });
              }
            }
            // Restore discount usage exactly once (same guarded transition).
            // The redemption record is kept for history; the cancelled order status
            // marks that redemption as no longer active.
            if (order.discountId) {
              const restored = await tx.discount.updateMany({
                where: { id: order.discountId, usedCount: { gt: 0 } },
                data: { usedCount: { decrement: 1 } },
              });
              discountUsageRestored = restored.count === 1;
            }
            stockRestored = true;
            await tx.orderStatusHistory.create({
              data: { orderId: id, fromStatus: order.status, toStatus: "CANCELLED", changedById: admin.id, note: "Cancelled by admin" },
            });
          } else {
            // Another request cancelled it first; just apply payment status.
            await tx.order.update({
              where: { id },
              data: { paymentStatus: targetPayment },
            });
          }
        } else {
          const data: { status?: UpdatableOrderStatus; paymentStatus?: PaymentStatusValue } = {};
          if (nextStatus !== undefined && nextStatus !== order.status) data.status = nextStatus;
          if (nextPaymentStatus !== undefined && nextPaymentStatus !== order.paymentStatus) data.paymentStatus = nextPaymentStatus;
          if (Object.keys(data).length > 0) {
            await tx.order.update({ where: { id }, data });
            if (data.status !== undefined) {
              statusChanged = true;
              await tx.orderStatusHistory.create({
                data: { orderId: id, fromStatus: order.status, toStatus: data.status, changedById: admin.id, note: "Status updated by admin" },
              });
            }
          }
        }

        const updated = await tx.order.findUniqueOrThrow({
          where: { id },
          select: {
            id: true,
            orderNumber: true,
            status: true,
            paymentStatus: true,
            total: true,
          },
        });

        return { order: updated, stockRestored, discountUsageRestored, statusChanged };
      },
      { timeout: 30000 },
    );

    return NextResponse.json(result);
  } catch (error) {
    return adminErrorResponse(error, "Update order error");
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    await requirePermission("order:delete");
    const { id } = await params;

    const order = await prisma.order.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!order) {
      throw new AdminError("Order not found", 404);
    }
    if (order.status !== "CANCELLED") {
      throw new AdminError(
        "Only cancelled orders can be deleted. Cancel the order first so stock is restored.",
        400,
      );
    }

    await prisma.order.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    return adminErrorResponse(error, "Delete order error");
  }
}
