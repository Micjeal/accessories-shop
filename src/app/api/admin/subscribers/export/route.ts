import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse } from "@/lib/admin-api";

function csvEscape(v: unknown) {
  const s = String(v ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET() {
  try {
    await requirePermission("marketing:manage");
    const rows = await prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" }, take: 5000 });
    const header = ["email", "isActive", "createdAt"];
    const lines = [header.join(",")];
    for (const r of rows) lines.push([csvEscape(r.email), csvEscape(r.isActive), csvEscape(r.createdAt.toISOString())].join(","));
    return new NextResponse(lines.join("\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=subscribers.csv" } });
  } catch (e) {
    return adminErrorResponse(e, "admin.subscribers.export");
  }
}
