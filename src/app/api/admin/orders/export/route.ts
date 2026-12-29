import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse } from "@/lib/admin-api";
import { analyticsRangeStart, resolveAnalyticsRange } from "@/lib/analytics";

export async function GET(request: Request) {
  await connection();
  try {
    await requirePermission("order:view");

    const { searchParams } = new URL(request.url);
    const rangeParam = searchParams.get("range");
    const range = rangeParam ? resolveAnalyticsRange(rangeParam) : null;

    const orders = await prisma.order.findMany({
      where: range ? { createdAt: { gte: analyticsRangeStart(range) } } : undefined,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        createdAt: true,
        customerName: true,
        phone: true,
        address: true,
        status: true,
        paymentStatus: true,
        total: true,
        items: { select: { productName: true, quantity: true, lineTotal: true } },
      },
    });

    const header = ["Order ID", "Order Number", "Date", "Customer", "Phone", "Address", "Status", "Payment", "Total (UGX)", "Items"];
    const escape = (value: string | number | null) => {
      const s = value == null ? "" : String(value);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = orders.map((o) => [
      o.id,
      o.orderNumber,
      o.createdAt.toISOString(),
      o.customerName,
      o.phone,
      o.address,
      o.status,
      o.paymentStatus,
      o.total,
      o.items.map((i) => `${i.productName} x${i.quantity} (${i.lineTotal})`).join("; "),
    ]);

    const csv = [header, ...rows].map((r) => r.map(escape).join(",")).join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": range
          ? `attachment; filename="orders-export-${range.toLowerCase()}.csv"`
          : 'attachment; filename="orders-export.csv"',
      },
    });
  } catch (error) {
    return adminErrorResponse(error, "Admin orders export");
  }
}
