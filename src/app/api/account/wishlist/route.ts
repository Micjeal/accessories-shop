import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const items = await prisma.wishlist.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, productId: true, createdAt: true, product: { select: { id: true, name: true, slug: true, imageUrl: true, price: true, isActive: true } } },
  });
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null) as any;
  const productId = typeof body?.productId === "string" ? body.productId : "";
  if (!productId) return NextResponse.json({ error: "productId is required." }, { status: 400 });
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });
  const existing = await prisma.wishlist.findUnique({ where: { userId_productId: { userId: user.id, productId } } });
  if (existing) return NextResponse.json({ item: existing, created: false });
  const item = await prisma.wishlist.create({ data: { userId: user.id, productId } });
  return NextResponse.json({ item, created: true }, { status: 201 });
}
