import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { AdminError } from "@/lib/admin";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { prisma } from "@/lib/db";
import { parseDiscountInput } from "@/lib/admin-discount-input";

export async function POST(request: Request) {
  try {
    await requirePermission("discount:create");
    const body = await readJsonObject(request);
    const data = parseDiscountInput(body);

    const existing = await prisma.discount.findUnique({ where: { code: data.code }, select: { id: true } });
    if (existing) {
      throw new AdminError("A discount code with this code already exists.", 409);
    }

    const discount = await prisma.discount.create({
      data,
      select: {
        id: true, code: true, description: true, type: true, value: true,
        minOrderTotal: true, maxDiscount: true, startsAt: true, endsAt: true,
        usageLimit: true, usedCount: true, isActive: true, createdAt: true,
      },
    });

    return NextResponse.json({ discount }, { status: 201 });
  } catch (error) {
    return adminErrorResponse(error, "Create discount error");
  }
}
