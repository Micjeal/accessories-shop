import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse } from "@/lib/admin-api";

export async function GET() {
  try {
    await requirePermission("marketing:manage");
    const items = await prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
    return NextResponse.json({ items });
  } catch (e) {
    return adminErrorResponse(e, "admin.subscribers.list");
  }
}
