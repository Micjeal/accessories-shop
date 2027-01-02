import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse } from "@/lib/admin-api";

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export async function GET() {
  try {
    await requirePermission("product:view");
    const items = await prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true, description: true, imageUrl: true, sortOrder: true },
    });

    const header = ["slug", "name", "description", "imageUrl", "sortOrder"];
    const lines = items.map((c) =>
      [c.slug, c.name, c.description ?? "", c.imageUrl ?? "", c.sortOrder].map(csvCell).join(","),
    );

    const csv = [header.join(","), ...lines].join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="categories-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    return adminErrorResponse(error, "admin.categories.export");
  }
}
