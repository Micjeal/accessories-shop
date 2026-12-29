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
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Account</p>
      <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A]">Wishlist</h1>
      <p className="mt-2 text-sm text-stone-600">Saved items you can come back to.</p>
      <div className="mt-6"><WishlistClient initialItems={items} /></div>
      <p className="mt-8 text-sm text-stone-500"><Link href="/account/addresses" className="underline decoration-[#d8d0c2] underline-offset-4 hover:text-[#0A0A0A]">Manage addresses</Link> � <Link href="/account/orders" className="underline decoration-[#d8d0c2] underline-offset-4 hover:text-[#0A0A0A]">My orders</Link></p>
    </main>
  );
}
