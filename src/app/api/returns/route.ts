import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

    const ip = getClientIp(request);
    const rl = await rateLimit(`return:${user.id}:${ip}`, 10, 60 * 60 * 1000);
    if (!rl.ok) return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });

    const body = await request.json().catch(() => null);
    const orderId = typeof body?.orderId === "string" ? body.orderId : "";
    const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
    const details = typeof body?.details === "string" ? body.details.trim() : "";
    if (!orderId || reason.length < 3) return NextResponse.json({ error: "Order and reason are required." }, { status: 400 });

    const order = await prisma.order.findFirst({ where: { id: orderId, userId: user.id }, select: { id: true, orderNumber: true } });
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

    const item = await prisma.returnRequest.create({
      data: { orderId: order.id, userId: user.id, reason, details: details || null },
    }).catch(() => null);

    if (!item) return NextResponse.json({ error: "Could not submit request. Make sure the returns migration is applied." }, { status: 500 });

    await prisma.adminNotification.create({
      data: { type: "return_request", title: "New return request", body: `Order ${order.orderNumber}: ${reason.slice(0, 80)}`, href: "/admin/returns" },
    }).catch(() => null);

    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (e) {
    console.error("Return request error:", e);
    return NextResponse.json({ error: "Could not submit request." }, { status: 500 });
  }
}
