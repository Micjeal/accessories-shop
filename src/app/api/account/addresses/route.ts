import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeUgandaPhone } from "@/lib/phone";

function clean(v: unknown, max: number) { return typeof v === "string" ? v.trim().slice(0, max) : ""; }

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const items = await prisma.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null) as any;
  const fullName = clean(body?.fullName, 120);
  const phone = normalizeUgandaPhone(clean(body?.phone, 40));
  const city = clean(body?.city, 80);
  const area = clean(body?.area, 120) || null;
  const addressLine = clean(body?.addressLine, 300);
  const label = clean(body?.label, 40) || null;
  const isDefault = body?.isDefault === true;
  if (!fullName || !phone || !city || !addressLine) return NextResponse.json({ error: "fullName, phone, city, and addressLine are required." }, { status: 400 });
  const created = await prisma.$transaction(async (tx) => {
    if (isDefault) await tx.address.updateMany({ where: { userId: user.id, isDefault: true }, data: { isDefault: false } });
    return tx.address.create({ data: { userId: user.id, fullName, phone, city, area, addressLine, label, isDefault } });
  });
  return NextResponse.json({ item: created }, { status: 201 });
}
