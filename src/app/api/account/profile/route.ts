import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeUgandaPhone } from "@/lib/phone";

function clean(v: unknown, max: number) { return typeof v === "string" ? v.trim().slice(0, max) : ""; }

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, name: true, email: true, phone: true, createdAt: true, emailVerifiedAt: true, role: { select: { name: true } } },
  });
  if (!profile) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ profile });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null) as any;
  const name = clean(body?.name, 120);
  const phoneRaw = clean(body?.phone, 40);
  const phone = phoneRaw ? normalizeUgandaPhone(phoneRaw) : null;
  if (!name) return NextResponse.json({ error: "Name is required." }, { status: 400 });
  if (phoneRaw && !phone) return NextResponse.json({ error: "Enter a valid Uganda phone number." }, { status: 400 });

  const profile = await prisma.user.update({
    where: { id: user.id },
    data: { name, phone },
    select: { id: true, name: true, email: true, phone: true, createdAt: true, emailVerifiedAt: true, role: { select: { name: true } } },
  });
  return NextResponse.json({ profile });
}
