import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { AdminError } from "@/lib/admin";
import { prisma } from "@/lib/db";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePermission("order:update");
    const { id } = await params;
    const body = await readJsonObject(request);
    const action = body.action;
    if (action !== "verify" && action !== "reject") throw new AdminError("Action must be verify or reject.", 400);

    const order = await prisma.order.findUnique({ where: { id }, select: { id: true, total: true, status: true, paymentStatus: true, transactionId: true, paymentMethod: true, phone: true } });
    if (!order) throw new AdminError("Order not found.", 404);

    const nextStatus = action === "verify" ? "PAID" : "FAILED";
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({ where: { id }, data: { paymentStatus: nextStatus } });
      const existing = await tx.payment.findFirst({ where: { orderId: id } });
      if (existing) {
        await tx.payment.update({ where: { id: existing.id }, data: { status: nextStatus, amount: order.total, reference: order.transactionId, phoneNumber: order.phone, method: order.paymentMethod ?? existing.method } });
      } else {
        await tx.payment.create({ data: { orderId: id, amount: order.total, status: nextStatus, reference: order.transactionId, phoneNumber: order.phone, method: order.paymentMethod ?? "MOBILE_MONEY", provider: "MANUAL" } });
      }
      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          fromStatus: order.status,
          toStatus: order.status,
          changedById: admin.id,
          note: action === "verify" ? "Payment verified by admin" : "Payment rejected by admin",
        },
      });
      return updated;
    }, { timeout: 30000 });

    return NextResponse.json({ order: { id: result.id, paymentStatus: result.paymentStatus } });
  } catch (error) {
    return adminErrorResponse(error, "Verify payment error");
  }
}
