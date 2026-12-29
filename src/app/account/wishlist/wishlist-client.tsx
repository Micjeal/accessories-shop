"use client";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/lib/cart";
import { formatUGX } from "@/lib/format";

type Item = { id: string; productId: string; product: { id: string; name: string; slug: string; imageUrl: string | null; price: number; isActive: boolean } };

export function WishlistClient({ initialItems }: { initialItems: Item[] }) {
  const [items, setItems] = useState(initialItems);
  const { addItem } = useCart();
  const [msg, setMsg] = useState<string | null>(null);

  async function remove(productId: string) {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
    await fetch(`/api/account/wishlist/${encodeURIComponent(productId)}`, { method: "DELETE" }).catch(() => {});
  }

  function moveToCart(item: Item) {
    // Cart is variant-based; send user to product page to choose variant/options.
    window.location.href = `/product/${item.product.slug}`;
  }

  if (items.length === 0) return <div className="rounded-2xl border border-[#e7e1d8] bg-white p-8 text-sm text-stone-600">Your wishlist is empty. <Link href="/search" className="underline decoration-[#d8d0c2] underline-offset-4">Browse products</Link></div>;

  return (
    <div className="space-y-3">
      {msg ? <p role="status" className="text-sm text-emerald-700">{msg}</p> : null}
      {items.map((item) => (
        <div key={item.id} className="flex flex-col gap-4 rounded-2xl border border-[#e7e1d8] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="h-20 w-16 overflow-hidden rounded-xl bg-[#efe9df]">{item.product.imageUrl ? <img src={item.product.imageUrl} alt={item.product.name} className="h-full w-full object-cover" /> : null}</div>
            <div>
              <Link href={`/product/${item.product.slug}`} className="font-medium text-[#0A0A0A] hover:underline">{item.product.name}</Link>
              <p className="mt-1 text-sm text-[#8a6722]">{formatUGX(item.product.price)}</p>
              {!item.product.isActive ? <p className="mt-1 text-xs text-stone-500">Currently unavailable</p> : null}
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => moveToCart(item)} className="inline-flex h-10 items-center rounded-full bg-[#0A0A0A] px-4 text-sm font-medium text-white">View product</button>
            <button type="button" onClick={() => void remove(item.productId)} className="inline-flex h-10 items-center rounded-full border border-[#d8d0c2] px-4 text-sm font-medium text-stone-700">Remove</button>
          </div>
        </div>
      ))}
    </div>
  );
}
