import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { logAudit } from "@/lib/audit";

const ALLOWED = new Set(["PENDING", "APPROVED", "REJECTED", "REFUNDED", "CLOSED"]);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requirePermission("order:update");
    const { id } = await params;
    const body = await readJsonObject(request);
    const status = typeof body.status === "string" ? body.status.toUpperCase().trim() : undefined;
    const adminNote = typeof body.adminNote === "string" ? body.adminNote.trim() : undefined;
    const data: any = {};
    if (status !== undefined) {
      if (!ALLOWED.has(status)) return NextResponse.json({ error: "Invalid status." }, { status: 400 });
      data.status = status;
    }
    if (adminNote !== undefined) data.adminNote = adminNote || null;
    if (Object.keys(data).length === 0) return NextResponse.json({ error: "No changes." }, { status: 400 });

    const item = await prisma.returnRequest.update({ where: { id }, data });
    await logAudit({ actorUserId: actor.id, actorEmail: actor.email, action: "return.update", entityType: "ReturnRequest", entityId: id, details: data });
    return NextResponse.json({ item });
  } catch (e: any) {
    if (e?.code === "P2025") return NextResponse.json({ error: "Return request not found." }, { status: 404 });
    return adminErrorResponse(e, "admin.returns.update");
  }
}
