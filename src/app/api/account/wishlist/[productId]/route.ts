import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function DELETE(_request: Request, { params }: { params: Promise<{ productId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { productId } = await params;
  const existing = await prisma.wishlist.findUnique({ where: { userId_productId: { userId: user.id, productId } } });
  if (!existing) return NextResponse.json({ error: "Not found." }, { status: 404 });
  await prisma.wishlist.delete({ where: { id: existing.id } });
  return NextResponse.json({ success: true });
}
