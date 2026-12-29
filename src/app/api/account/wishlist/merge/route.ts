import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null) as any;
  const ids = Array.isArray(body?.productIds) ? body.productIds.filter((x: unknown) => typeof x === "string").slice(0, 100) : [];
  let merged = 0;
  for (const productId of ids) {
    try {
      await prisma.wishlist.upsert({
        where: { userId_productId: { userId: user.id, productId } },
        update: {},
        create: { userId: user.id, productId },
      });
      merged++;
    } catch { /* ignore invalid ids/duplicates */ }
  }
  return NextResponse.json({ merged });
}
