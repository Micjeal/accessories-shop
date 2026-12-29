import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { AdminError } from "@/lib/admin";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { prisma } from "@/lib/db";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    await requirePermission("marketing:manage");
    const { id } = await params;
    const body = await readJsonObject(request);
    if (typeof body.isActive !== "boolean") {
      throw new AdminError("isActive must be a boolean.", 400);
    }
    const existing = await prisma.newsletterSubscriber.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new AdminError("Subscriber not found.", 404);
    const subscriber = await prisma.newsletterSubscriber.update({ where: { id }, data: { isActive: body.isActive }, select: { id: true, email: true, isActive: true } });
    return NextResponse.json({ subscriber });
  } catch (error) {
    return adminErrorResponse(error, "Update subscriber error");
  }
}
