import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { AdminError } from "@/lib/admin";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";

const MAX_BULK_IDS = 500;

type BulkAction = "activate" | "deactivate" | "setCategory" | "feature" | "unfeature";

export async function POST(request: Request) {
  try {
    await requirePermission("product:update");
    const body = await readJsonObject(request);

    const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === "string" && id.length > 0) : [];
    if (ids.length === 0) throw new AdminError("Select at least one product.", 400);
    if (ids.length > MAX_BULK_IDS) throw new AdminError(`Cannot update more than ${MAX_BULK_IDS} products at once.`, 400);

    const action = body.action as BulkAction;
    if (!["activate", "deactivate", "setCategory", "feature", "unfeature"].includes(action)) {
      throw new AdminError("Unknown bulk action.", 400);
    }

    const data: { isActive?: boolean; isFeatured?: boolean; categoryId?: string } = {};
    switch (action) {
      case "activate": data.isActive = true; break;
      case "deactivate": data.isActive = false; break;
      case "feature": data.isFeatured = true; break;
      case "unfeature": data.isFeatured = false; break;
      case "setCategory": {
        const categoryId = typeof body.categoryId === "string" ? body.categoryId.trim() : "";
        if (!categoryId) throw new AdminError("categoryId is required for setCategory.", 400);
        const category = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
        if (!category) throw new AdminError("Selected category was not found.", 400);
        data.categoryId = categoryId;
        break;
      }
    }

    const result = await prisma.product.updateMany({ where: { id: { in: ids } }, data });
    revalidateTag("catalog", "max");
    return NextResponse.json({ updated: result.count });
  } catch (error) {
    return adminErrorResponse(error, "admin.products.bulk");
  }
}
