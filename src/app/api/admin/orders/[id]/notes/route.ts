import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { logAudit } from "@/lib/audit";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission("order:view");
    const { id } = await params;
    const items = await prisma.orderNote.findMany({
      where: { orderId: id },
      orderBy: { createdAt: "desc" },
      include: { author: { select: { name: true, email: true } } },
    }).catch(() => []);
    return NextResponse.json({ items });
  } catch (e) {
    return adminErrorResponse(e, "admin.orders.notes.list");
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requirePermission("order:update");
    const { id } = await params;
    const body = await readJsonObject(request);
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (!note) return NextResponse.json({ error: "Note is required." }, { status: 400 });
    const item = await prisma.orderNote.create({ data: { orderId: id, authorUserId: actor.id, note } });
    await logAudit({ actorUserId: actor.id, actorEmail: actor.email, action: "order.note.create", entityType: "Order", entityId: id });
    return NextResponse.json({ item }, { status: 201 });
  } catch (e) {
    return adminErrorResponse(e, "admin.orders.notes.create");
  }
}
