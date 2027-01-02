import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";

export async function GET() {
  try {
    await requirePermission("analytics:view");
    const items = await prisma.adminNotification.findMany({ orderBy: { createdAt: "desc" }, take: 100 }).catch(() => []);
    const unreadCount = await prisma.adminNotification.count({ where: { isRead: false } }).catch(() => 0);
    return NextResponse.json({ items, unreadCount });
  } catch (e) {
    return adminErrorResponse(e, "admin.notifications.list");
  }
}

export async function PATCH(request: Request) {
  try {
    await requirePermission("analytics:view");
    const body = await readJsonObject(request);
    if (body.markAllRead) {
      await prisma.adminNotification.updateMany({ where: { isRead: false }, data: { isRead: true } });
      return NextResponse.json({ ok: true });
    }
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    await prisma.adminNotification.update({ where: { id }, data: { isRead: true } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return adminErrorResponse(e, "admin.notifications.update");
  }
}
