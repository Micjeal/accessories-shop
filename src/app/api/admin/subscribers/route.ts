import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse } from "@/lib/admin-api";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  try {
    await requirePermission("marketing:manage");
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format");
    const subscribers = await prisma.newsletterSubscriber.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, email: true, isActive: true, createdAt: true, updatedAt: true },
    });

    if (format === "csv") {
      const header = ["Email", "Active", "Created At"];
      const escape = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
      const rows = subscribers.map((s) => [s.email, s.isActive ? "yes" : "no", s.createdAt.toISOString()]);
      const csv = [header, ...rows].map((r) => r.map((v) => escape(String(v))).join(",")).join("\n");
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="newsletter-subscribers.csv"',
        },
      });
    }

    return NextResponse.json({ subscribers });
  } catch (error) {
    return adminErrorResponse(error, "List subscribers error");
  }
}
