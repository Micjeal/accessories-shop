import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse } from "@/lib/admin-api";

function esc(v: unknown) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET() {
  try {
    await requirePermission("product:view");
    const rows = await prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, slug: true, price: true, compareAtPrice: true, isActive: true, isFeatured: true, category: { select: { name: true } }, variants: { select: { stock: true } } },
    });
    const header = ["id","name","slug","category","price","compareAtPrice","totalStock","isActive","isFeatured"];
    const lines = [header.join(",")];
    for (const r of rows) {
      const totalStock = r.variants.reduce((sum, v) => sum + v.stock, 0);
      lines.push([r.id,r.name,r.slug,r.category?.name ?? "",r.price,r.compareAtPrice ?? "",totalStock,r.isActive,r.isFeatured].map(esc).join(","));
    }
    return new NextResponse(lines.join("\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=products-export.csv" } });
  } catch (e) {
    return adminErrorResponse(e, "admin.products.export");
  }
}
