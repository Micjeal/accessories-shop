import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
    const ip = getClientIp(request);
    const rl = await rateLimit(`payproof:${user.id}:${ip}`, 10, 60 * 60 * 1000);
    if (!rl.ok) return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });

    const { id } = await params;
    const body = await request.json().catch(() => null);
    const momoReference = typeof body?.momoReference === "string" ? body.momoReference.trim() : "";
    const paymentProofNote = typeof body?.paymentProofNote === "string" ? body.paymentProofNote.trim() : "";
    if (!momoReference && !paymentProofNote) return NextResponse.json({ error: "Provide a MoMo reference or note." }, { status: 400 });

    const order = await prisma.order.findFirst({ where: { id, userId: user.id }, select: { id: true, orderNumber: true } });
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

    await prisma.order.update({
      where: { id: order.id },
      data: {
        momoReference: momoReference || undefined,
        paymentProofNote: paymentProofNote || undefined,
        paymentStatus: "PENDING_VERIFICATION",
      } as any,
    });

    await prisma.adminNotification.create({
      data: { type: "payment_proof", title: "Payment proof submitted", body: `Order ${order.orderNumber} submitted MoMo/payment details.`, href: `/admin/orders/${order.id}` },
    }).catch(() => null);

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Payment proof error:", e);
    return NextResponse.json({ error: "Could not submit payment details." }, { status: 500 });
  }
}
