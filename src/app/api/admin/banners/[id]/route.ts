import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { AdminError } from "@/lib/admin";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { prisma } from "@/lib/db";
import { parseBannerInput } from "@/lib/admin-banner-input";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    await requirePermission("marketing:manage");
    const { id } = await params;
    const body = await readJsonObject(request);
    const data = parseBannerInput(body);

    const existing = await prisma.banner.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new AdminError("Banner not found.", 404);

    const banner = await prisma.banner.update({ where: { id }, data });
    revalidateTag("catalog", "max");
    return NextResponse.json({ banner });
  } catch (error) {
    return adminErrorResponse(error, "Update banner error");
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    await requirePermission("marketing:manage");
    const { id } = await params;
    const existing = await prisma.banner.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new AdminError("Banner not found.", 404);
    await prisma.banner.delete({ where: { id } });
    revalidateTag("catalog", "max");
    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    return adminErrorResponse(error, "Delete banner error");
  }
}
