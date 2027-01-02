import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = await rateLimit(`contact:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.ok) return NextResponse.json({ error: "Too many requests. Please wait and try again." }, { status: 429 });

    const body = await request.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
    const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
    const message = typeof body?.message === "string" ? body.message.trim() : "";

    if (name.length < 2) return NextResponse.json({ error: "Name is required." }, { status: 400 });
    if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
    if (message.length < 5) return NextResponse.json({ error: "Message is required." }, { status: 400 });

    await prisma.contactMessage.create({
      data: { name, email, phone: phone || null, subject: subject || null, message },
    });
    await prisma.adminNotification.create({
      data: { type: "contact", title: "New contact message", body: `${name} (${email})`, href: "/admin/messages" },
    }).catch(() => null);

    return NextResponse.json({ ok: true, message: "Message received. We will get back to you soon." }, { status: 201 });
  } catch (e) {
    console.error("Contact message error:", e);
    return NextResponse.json({ error: "Could not send message." }, { status: 500 });
  }
}
