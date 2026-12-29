import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeUgandaPhone } from "@/lib/phone";
function clean(v: unknown, max: number) { return typeof v === "string" ? v.trim().slice(0, max) : ""; }

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const existing = await prisma.address.findUnique({ where: { id } });
  if (!existing || existing.userId !== user.id) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const body = await request.json().catch(() => null) as any;
  const fullName = body?.fullName !== undefined ? clean(body.fullName, 120) : existing.fullName;
  const phone = body?.phone !== undefined ? normalizeUgandaPhone(clean(body.phone, 40)) : existing.phone;
  const city = body?.city !== undefined ? clean(body.city, 80) : existing.city;
  const area = body?.area !== undefined ? (clean(body.area, 120) || null) : existing.area;
  const addressLine = body?.addressLine !== undefined ? clean(body.addressLine, 300) : existing.addressLine;
  const label = body?.label !== undefined ? (clean(body.label, 40) || null) : existing.label;
  const isDefault = body?.isDefault !== undefined ? body.isDefault === true : existing.isDefault;
  if (!fullName || !phone || !city || !addressLine) return NextResponse.json({ error: "fullName, phone, city, and addressLine are required." }, { status: 400 });
  const updated = await prisma.$transaction(async (tx) => {
    if (isDefault) await tx.address.updateMany({ where: { userId: user.id, isDefault: true, NOT: { id } }, data: { isDefault: false } });
    return tx.address.update({ where: { id }, data: { fullName, phone, city, area, addressLine, label, isDefault } });
  });
  return NextResponse.json({ item: updated });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const existing = await prisma.address.findUnique({ where: { id } });
  if (!existing || existing.userId !== user.id) return NextResponse.json({ error: "Not found." }, { status: 404 });
  await prisma.address.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
