import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { AdminError } from "@/lib/admin";
import { prisma } from "@/lib/db";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission("product:update");
    const { id } = await params;
    const body = await readJsonObject(request);
    const url = typeof body.url === "string" ? body.url.trim() : "";
    if (!url || !url.startsWith("/uploads/products/")) throw new AdminError("A valid uploaded image URL is required.", 400);
    const isPrimary = body.isPrimary === true;
    const sortOrder = typeof body.sortOrder === "number" && Number.isInteger(body.sortOrder) ? body.sortOrder : 0;

    const product = await prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!product) throw new AdminError("Product not found.", 404);

    const created = await prisma.$transaction(async (tx) => {
      if (isPrimary) await tx.productImage.updateMany({ where: { productId: id }, data: { isPrimary: false } });
      const row = await tx.productImage.create({ data: { productId: id, url, sortOrder, isPrimary } });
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
