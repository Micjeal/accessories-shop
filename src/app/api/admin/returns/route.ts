import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse } from "@/lib/admin-api";

export async function GET() {
  try {
    await requirePermission("order:view");
    const items = await prisma.returnRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { order: { select: { orderNumber: true, customerName: true } }, user: { select: { name: true, email: true } } },
    }).catch(() => []);
    return NextResponse.json({ items });
  } catch (e) {
    return adminErrorResponse(e, "admin.returns.list");
  }
}
