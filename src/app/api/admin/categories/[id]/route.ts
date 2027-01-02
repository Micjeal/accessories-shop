import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { logAudit } from "@/lib/audit";

function slugify(v: string) {
  return v.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requirePermission("product:update");
    const { id } = await params;
    const body = await readJsonObject(request);
    const data: any = {};
    if (typeof body.name === "string") data.name = body.name.trim();
    if (typeof body.slug === "string") data.slug = slugify(body.slug);
    if (typeof body.description === "string") data.description = body.description.trim() || null;
    if (typeof body.imageUrl === "string") data.imageUrl = body.imageUrl.trim() || null;
    if (body.sortOrder !== undefined) {
      const sortOrder = Number(body.sortOrder);
      if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 1_000_000) {
        return NextResponse.json({ error: "Sort order must be a non-negative whole number." }, { status: 400 });
      }
      data.sortOrder = sortOrder;
    }
    if (data.name !== undefined && data.name.length < 2) return NextResponse.json({ error: "Category name is required." }, { status: 400 });
    if (data.slug !== undefined && !data.slug) return NextResponse.json({ error: "Valid slug is required." }, { status: 400 });

    const item = await prisma.category.update({ where: { id }, data });
    await logAudit({ actorUserId: actor.id, actorEmail: actor.email, action: "category.update", entityType: "Category", entityId: item.id, details: data });
    revalidateTag("catalog", "max");
    return NextResponse.json({ item });
  } catch (e: any) {
    if (e?.code === "P2002") return NextResponse.json({ error: "Category name/slug already exists." }, { status: 409 });
    return adminErrorResponse(e, "admin.categories");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requirePermission("product:delete");
    const { id } = await params;
    const count = await prisma.product.count({ where: { categoryId: id } });
    if (count > 0) return NextResponse.json({ error: "Cannot delete a category that still has products. Move products first." }, { status: 400 });
    await prisma.category.delete({ where: { id } });
    await logAudit({ actorUserId: actor.id, actorEmail: actor.email, action: "category.delete", entityType: "Category", entityId: id });
    revalidateTag("catalog", "max");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return adminErrorResponse(e, "admin.categories");
  }
}
