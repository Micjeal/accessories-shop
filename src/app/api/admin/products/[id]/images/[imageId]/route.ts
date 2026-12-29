import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { AdminError } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { deleteStoredImage } from "@/lib/uploads";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string; imageId: string }> }) {
  try {
    await requirePermission("product:update");
    const { id, imageId } = await params;
    const body = await readJsonObject(request);
    const existing = await prisma.productImage.findUnique({ where: { id: imageId } });
    if (!existing || existing.productId !== id) throw new AdminError("Image not found.", 404);

    const data: { isPrimary?: boolean; sortOrder?: number } = {};
    if (body.isPrimary !== undefined) {
      if (typeof body.isPrimary !== "boolean") throw new AdminError("isPrimary must be boolean.", 400);
      data.isPrimary = body.isPrimary;
    }
    if (body.sortOrder !== undefined) {
      if (typeof body.sortOrder !== "number" || !Number.isInteger(body.sortOrder) || body.sortOrder < 0 || body.sortOrder > 9999) throw new AdminError("sortOrder must be a whole number.", 400);
      data.sortOrder = body.sortOrder;
    }
    if (Object.keys(data).length === 0) throw new AdminError("No valid fields to update.", 400);

    const image = await prisma.$transaction(async (tx) => {
      if (data.isPrimary === true) {
        await tx.productImage.updateMany({ where: { productId: id }, data: { isPrimary: false } });
      }
      const updated = await tx.productImage.update({ where: { id: imageId }, data });
      if (data.isPrimary === true) {
        await tx.product.update({ where: { id }, data: { imageUrl: updated.url } });
      }
      return updated;
    });

    return NextResponse.json({ image });
  } catch (error) {
    return adminErrorResponse(error, "Update product image error");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string; imageId: string }> }) {
  try {
    await requirePermission("product:update");
    const { id, imageId } = await params;
    const existing = await prisma.productImage.findUnique({ where: { id: imageId } });
    if (!existing || existing.productId !== id) throw new AdminError("Image not found.", 404);
    await prisma.$transaction(async (tx) => {
      await tx.productImage.delete({ where: { id: imageId } });
      if (existing.isPrimary) {
        const next = await tx.productImage.findFirst({ where: { productId: id }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
        if (next) {
          await tx.productImage.update({ where: { id: next.id }, data: { isPrimary: true } });
          await tx.product.update({ where: { id }, data: { imageUrl: next.url } });
        }
      }
    });

    // Best-effort/explicit storage cleanup after DB delete.
    await deleteStoredImage({ url: existing.url, publicId: existing.publicId });

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("Cloudinary")) {
      return NextResponse.json({ error: message }, { status: 500 });
    }
    return adminErrorResponse(error, "Delete product image error");
  }
}
