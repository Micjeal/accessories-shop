import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { WishlistClient } from "./wishlist-client";

export const instant = false;

export default async function WishlistPage() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/wishlist");
  const items = await prisma.wishlist.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, productId: true, product: { select: { id: true, name: true, slug: true, imageUrl: true, price: true, isActive: true } } },
  });
  return (
    <div>
      <header className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">My account</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A] sm:text-5xl">Wishlist</h1>
        <p className="mt-2 text-sm text-stone-600">Saved items you can come back to.</p>
      </header>
      <WishlistClient initialItems={items} />
    </div>
  );
}
