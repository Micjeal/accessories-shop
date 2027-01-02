import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { AdminError } from "@/lib/admin";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";

const MAX_CATEGORIES = 1000;

export async function POST(request: Request) {
  try {
    await requirePermission("product:update");
    const body = await readJsonObject(request);
    const ids = Array.isArray(body.ids) ? body.ids : null;
    if (!ids || ids.length === 0 || ids.length > MAX_CATEGORIES) {
      throw new AdminError(`Provide between 1 and ${MAX_CATEGORIES} category ids.`, 400);
    }
    if (!ids.every((id) => typeof id === "string" && id.length > 0)) {
      throw new AdminError("Category ids must be strings.", 400);
    }

    // Verify the list covers every category exactly once so no category is
    // left with a stale sort position.
    const existing = await prisma.category.findMany({ select: { id: true } });
    const existingIds = new Set(existing.map((c) => c.id));
    const seen = new Set<string>();
    for (const id of ids) {
      if (!existingIds.has(id)) throw new AdminError("Unknown category id in reorder list.", 400);
      if (seen.has(id)) throw new AdminError("Duplicate category id in reorder list.", 400);
      seen.add(id);
    }
    if (seen.size !== existingIds.size) {
      throw new AdminError("Reorder list must include every category.", 400);
    }

    await prisma.$transaction(
      ids.map((id, index) =>
        prisma.category.update({ where: { id }, data: { sortOrder: index } }),
      ),
    );

    revalidateTag("catalog", "max");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return adminErrorResponse(error, "admin.categories.reorder");
  }
}
