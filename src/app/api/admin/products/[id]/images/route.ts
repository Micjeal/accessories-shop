import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { AdminError } from "@/lib/admin";
import { prisma } from "@/lib/db";

function isAllowedImageUrl(url: string) {
  if (url.startsWith("/uploads/products/")) return true;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    // Allow Cloudinary delivery URLs; keep local paths for dev/legacy.
    const host = u.hostname.toLowerCase();
    return host === "res.cloudinary.com" || host.endsWith(".cloudinary.com");
  } catch {
    return false;
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission("product:update");
    const { id } = await params;
    const body = await readJsonObject(request);
    const url = typeof body.url === "string" ? body.url.trim() : "";
    if (!url || !isAllowedImageUrl(url)) throw new AdminError("A valid uploaded image URL is required.", 400);
    const publicId = typeof body.publicId === "string" && body.publicId.trim() ? body.publicId.trim() : null;
    const isPrimary = body.isPrimary === true;
    const sortOrder = typeof body.sortOrder === "number" && Number.isInteger(body.sortOrder) ? body.sortOrder : 0;

    const product = await prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!product) throw new AdminError("Product not found.", 404);

    const created = await prisma.$transaction(async (tx) => {
      if (isPrimary) await tx.productImage.updateMany({ where: { productId: id }, data: { isPrimary: false } });
      const row = await tx.productImage.create({ data: { productId: id, url, publicId, sortOrder, isPrimary } });
      if (isPrimary) await tx.product.update({ where: { id }, data: { imageUrl: url } });
      const count = await tx.productImage.count({ where: { productId: id } });
      if (count === 1) {
        await tx.productImage.update({ where: { id: row.id }, data: { isPrimary: true } });
        await tx.product.update({ where: { id }, data: { imageUrl: url } });
        return { ...row, isPrimary: true };
      }
      return row;
    });
    return NextResponse.json({ image: created }, { status: 201 });
  } catch (error) {
    return adminErrorResponse(error, "Create product image error");
  }
}
