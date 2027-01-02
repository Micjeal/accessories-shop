import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { parseProductCreateInput } from "@/lib/admin-product-input";
import { createProduct } from "@/lib/admin-products";

export async function POST(request: Request) {
  try {
    await requirePermission("product:create");
    const body = await readJsonObject(request);
    const input = parseProductCreateInput(body);
    const product = await createProduct(input);
    revalidateTag("catalog", "max");
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return adminErrorResponse(error, "Create product error");
  }
}
