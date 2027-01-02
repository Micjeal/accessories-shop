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
    await requirePermission("order:view");
    const orders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 1000,
      select: {
        id: true,
        orderNumber: true,
        createdAt: true,
        status: true,
        paymentStatus: true,
        paymentMethod: true,
        total: true,
        subtotal: true,
        deliveryFee: true,
        discountAmount: true,
        customerName: true,
        phone: true,
        address: true,
        deliveryZone: true,
      },
    });

    const header = ["id","orderNumber","createdAt","status","paymentStatus","paymentMethod","total","subtotal","deliveryFee","discountAmount","customerName","phone","address","deliveryZone"];
    const lines = [header.join(",")];
    for (const o of orders) {
      lines.push(header.map((k) => csvEscape((o as any)[k] instanceof Date ? (o as any)[k].toISOString() : (o as any)[k])).join(","));
    }
    return new NextResponse(lines.join("\n"), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": "attachment; filename=orders-export.csv",
      },
    });
  } catch (e) {
    return adminErrorResponse(e, "admin.orders.export");
  }
}
