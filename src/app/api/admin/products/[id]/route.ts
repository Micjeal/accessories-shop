import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { parseProductUpdateInput } from "@/lib/admin-product-input";
import { deleteProduct, updateProduct } from "@/lib/admin-products";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    await requirePermission("product:update");
    const { id } = await params;
    const body = await readJsonObject(request);
    const input = parseProductUpdateInput(body);
    const product = await updateProduct(id, input);
    revalidateTag("catalog", "max");
    return NextResponse.json({ product });
  } catch (error) {
    return adminErrorResponse(error, "Update product error");
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    await requirePermission("product:delete");
    const { id } = await params;
    const result = await deleteProduct(id);
    revalidateTag("catalog", "max");
    return NextResponse.json(result);
  } catch (error) {
    return adminErrorResponse(error, "Delete product error");
  }
}
