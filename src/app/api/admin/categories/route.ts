import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { logAudit } from "@/lib/audit";

function slugify(v: string) {
  return v.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export async function GET() {
  try {
    await requirePermission("product:view");
    const items = await prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json({ items });
  } catch (e) {
    return adminErrorResponse(e, "admin.categories");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("product:create");
    const body = await readJsonObject(request);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
    const slugInput = typeof body.slug === "string" ? body.slug.trim() : "";
    if (name.length < 2) return NextResponse.json({ error: "Category name is required." }, { status: 400 });
    const slug = slugify(slugInput || name);
    if (!slug) return NextResponse.json({ error: "Valid slug is required." }, { status: 400 });

    const item = await prisma.category.create({
      data: { name, slug, description: description || null, imageUrl: imageUrl || null },
    });
    await logAudit({ actorUserId: actor.id, actorEmail: actor.email, action: "category.create", entityType: "Category", entityId: item.id, details: { name: item.name } });
    revalidateTag("catalog", "max");
    return NextResponse.json({ item }, { status: 201 });
  } catch (e: any) {
    if (e?.code === "P2002") return NextResponse.json({ error: "Category name/slug already exists." }, { status: 409 });
    return adminErrorResponse(e, "admin.categories");
  }
}
