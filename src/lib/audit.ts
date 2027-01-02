import { prisma } from "@/lib/db";

export async function logAudit(entry: {
  actorUserId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: unknown;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorUserId: entry.actorUserId ?? null,
        actorEmail: entry.actorEmail ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        details: (entry.details as any) ?? null,
      },
    });
  } catch (e) {
    console.error("Audit log write failed:", e);
  }
}
