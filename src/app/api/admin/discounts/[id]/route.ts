import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { AdminError } from "@/lib/admin";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { prisma } from "@/lib/db";
import { parseDiscountInput } from "@/lib/admin-discount-input";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    await requirePermission("discount:update");
    const { id } = await params;
    const body = await readJsonObject(request);
    const data = parseDiscountInput(body);

    const existing = await prisma.discount.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new AdminError("Discount not found.", 404);
    }

    const codeOwner = await prisma.discount.findUnique({
      where: { code: data.code },
      select: { id: true },
    });
    if (codeOwner && codeOwner.id !== id) {
      throw new AdminError("A discount code with this code already exists.", 409);
    }

    const discount = await prisma.discount.update({
      where: { id },
      data,
      select: {
        id: true, code: true, description: true, type: true, value: true,
        minOrderTotal: true, maxDiscount: true, startsAt: true, endsAt: true,
        usageLimit: true, usedCount: true, isActive: true, createdAt: true, updatedAt: true,
      },
    });

    return NextResponse.json({ discount });
  } catch (error) {
    return adminErrorResponse(error, "Update discount error");
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    await requirePermission("discount:delete");
    const { id } = await params;

    const discount = await prisma.discount.findUnique({
      where: { id },
      select: { id: true, code: true, isActive: true, _count: { select: { redemptions: true } } },
    });
    if (!discount) {
      throw new AdminError("Discount not found.", 404);
    }

    // Soft-deactivate when redemptions exist so order/financial history is preserved.
    if (discount._count.redemptions > 0) {
      const updated = await prisma.discount.update({
        where: { id },
        data: { isActive: false },
        select: { id: true, code: true, isActive: true },
      });
      return NextResponse.json({
        deactivated: true,
        deleted: false,
        discount: updated,
        message:
          "Discount has redemptions and was deactivated instead of deleted to preserve order history.",
      });
    }

    await prisma.discount.delete({ where: { id } });
    return NextResponse.json({ deleted: true, deactivated: false, id });
  } catch (error) {
    return adminErrorResponse(error, "Delete discount error");
  }
}
