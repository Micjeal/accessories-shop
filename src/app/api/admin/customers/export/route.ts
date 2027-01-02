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
    await requirePermission("user:view");
    const rows = await prisma.user.findMany({
      where: { role: { name: "CUSTOMER" } },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, email: true, phone: true, isActive: true, emailVerifiedAt: true, createdAt: true, _count: { select: { orders: true } } },
    });
    const header = ["id","name","email","phone","isActive","emailVerified","orders","createdAt"];
    const lines = [header.join(",")];
    for (const r of rows) lines.push([r.id,r.name ?? "",r.email,r.phone ?? "",r.isActive, r.emailVerifiedAt ? "yes" : "no", r._count.orders, r.createdAt.toISOString()].map(esc).join(","));
    return new NextResponse(lines.join("\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=customers-export.csv" } });
  } catch (e) {
    return adminErrorResponse(e, "admin.customers.export");
  }
}
