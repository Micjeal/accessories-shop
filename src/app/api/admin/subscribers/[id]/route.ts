import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { logAudit } from "@/lib/audit";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requirePermission("marketing:manage");
    const { id } = await params;
    const body = await readJsonObject(request);
    const isActive = typeof body.isActive === "boolean" ? body.isActive : undefined;
    if (isActive === undefined) return NextResponse.json({ error: "isActive is required." }, { status: 400 });
    const item = await prisma.newsletterSubscriber.update({ where: { id }, data: { isActive } });
    await logAudit({ actorUserId: actor.id, actorEmail: actor.email, action: "subscriber.update", entityType: "NewsletterSubscriber", entityId: id, details: { isActive } });
    return NextResponse.json({ item });
  } catch (e) {
    return adminErrorResponse(e, "admin.subscribers.update");
  }
}
