import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    await requirePermission("product:view");
    const items = await prisma.stockMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { variant: { select: { sku: true, color: true, size: true, product: { select: { name: true } } } }, actor: { select: { name: true, email: true } } },
    }).catch(() => []);
    return NextResponse.json({ items });
  } catch (e) {
    return adminErrorResponse(e, "admin.stockMovements.list");
  }
}

export async function POST(request: Request) {
  try {
    const user = await requirePermission("product:update");
    const body = await readJsonObject(request);
    const variantId = typeof body.variantId === "string" ? body.variantId : "";
    const delta = typeof body.delta === "number" && Number.isFinite(body.delta) ? Math.trunc(body.delta) : NaN;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (!variantId || !Number.isFinite(delta) || delta === 0) return NextResponse.json({ error: "variantId and non-zero delta are required." }, { status: 400 });
    if (!reason) return NextResponse.json({ error: "Reason is required." }, { status: 400 });

    const result = await prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.update({ where: { id: variantId }, data: { stock: { increment: delta } }, select: { id: true, stock: true } });
      const movement = await tx.stockMovement.create({
        data: { variantId, delta, reason, note: note || null, actorUserId: user.id },
      });
      return { variant, movement };
    });

    await logAudit({ actorUserId: user.id, actorEmail: user.email, action: "stock.adjust", entityType: "ProductVariant", entityId: variantId, details: { delta, reason, note } });
    return NextResponse.json(result, { status: 201 });
  } catch (e: any) {
    if (e?.code === "P2025") return NextResponse.json({ error: "Variant not found." }, { status: 404 });
    return adminErrorResponse(e, "admin.stockMovements.create");
  }
}
