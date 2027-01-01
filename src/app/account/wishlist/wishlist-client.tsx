"use client";
import Link from "next/link";
import { useState } from "react";
import { formatUGX } from "@/lib/format";
import { useWishlist } from "@/components/wishlist-button";

type Item = { id: string; productId: string; product: { id: string; name: string; slug: string; imageUrl: string | null; price: number; isActive: boolean } };

export function WishlistClient({ initialItems }: { initialItems: Item[] }) {
  const [items, setItems] = useState(initialItems);
  const { toggle, ids } = useWishlist();

  async function remove(productId: string) {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
    if (ids.has(productId)) {
      await toggle(productId); // toggles off + syncs server
    } else {
      await fetch(`/api/account/wishlist/${encodeURIComponent(productId)}`, { method: "DELETE", credentials: "same-origin" }).catch(() => {});
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-[#e7e1d8] bg-white p-10 text-center">
        <p className="font-serif text-2xl text-[#0A0A0A]">Your wishlist is empty</p>
        <p className="mt-2 text-sm text-stone-600">Save items you like and come back to them anytime.</p>
        <Link href="/search" className="mt-5 inline-flex h-11 items-center rounded-full bg-[#0A0A0A] px-6 text-sm font-medium text-white">Browse products</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.id} className="flex gap-4 rounded-2xl border border-[#e7e1d8] bg-white p-4 shadow-sm">
          <Link href={`/product/${item.product.slug}`} className="h-28 w-24 shrink-0 overflow-hidden rounded-xl bg-[#efe9df]">
            {item.product.imageUrl ? <img src={item.product.imageUrl} alt={item.product.name} className="h-full w-full object-cover transition duration-300 hover:scale-[1.03]" /> : null}
          </Link>
          <div className="min-w-0 flex-1">
            <Link href={`/product/${item.product.slug}`} className="line-clamp-2 font-medium text-[#0A0A0A] hover:underline">{item.product.name}</Link>
            <p className="mt-2 text-sm font-semibold text-[#8a6722]">{formatUGX(item.product.price)}</p>
            {!item.product.isActive ? <p className="mt-1 text-xs text-stone-500">Currently unavailable</p> : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/product/${item.product.slug}`} className="inline-flex h-9 items-center rounded-full bg-[#0A0A0A] px-4 text-xs font-medium text-white">View product</Link>
              <button type="button" onClick={() => void remove(item.productId)} className="inline-flex h-9 items-center rounded-full border border-[#d8d0c2] px-4 text-xs font-medium text-stone-700 hover:border-[#b9ad98]">Remove</button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
