import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { AdminError } from "@/lib/admin";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { prisma } from "@/lib/db";

const ALLOWED = ["PENDING", "APPROVED", "REJECTED"] as const;
type ReviewStatusValue = (typeof ALLOWED)[number];

function isStatus(value: unknown): value is ReviewStatusValue {
  return typeof value === "string" && (ALLOWED as readonly string[]).includes(value);
}

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    await requirePermission("review:moderate");
    const { id } = await params;
    const body = await readJsonObject(request);

    if (!isStatus(body.status)) {
      throw new AdminError(`Invalid status. Allowed: ${ALLOWED.join(", ")}`, 400);
    }

    const existing = await prisma.review.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new AdminError("Review not found.", 404);

    const review = await prisma.review.update({
      where: { id },
      data: { status: body.status },
      select: { id: true, status: true, productId: true, userId: true },
    });

    return NextResponse.json({ review });
  } catch (error) {
    return adminErrorResponse(error, "Moderate review error");
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    await requirePermission("review:moderate");
    const { id } = await params;

    const existing = await prisma.review.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new AdminError("Review not found.", 404);

    await prisma.review.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    return adminErrorResponse(error, "Delete review error");
  }
}
