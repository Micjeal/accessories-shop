"use client";
import { useEffect, useState } from "react";

const KEY = "wishlist_product_ids";
function readIds(): string[] { try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; } }
function writeIds(ids: string[]) { try { localStorage.setItem(KEY, JSON.stringify(ids.slice(0, 200))); } catch {} }

export function WishlistButton({ productId, className = "" }: { productId: string; className?: string }) {
  const [active, setActive] = useState(false);
  useEffect(() => { setActive(readIds().includes(productId)); }, [productId]);

  async function toggle(e?: React.MouseEvent) {
    e?.preventDefault();
    e?.stopPropagation();
    const ids = readIds();
    const next = !ids.includes(productId);
    const updated = next ? [...ids, productId] : ids.filter((id) => id !== productId);
    writeIds(updated);
    setActive(next);
    try {
      if (next) await fetch("/api/account/wishlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId }) });
      else await fetch(`/api/account/wishlist/${encodeURIComponent(productId)}`, { method: "DELETE" });
    } catch {}
  }

  return (
    <button type="button" aria-label={active ? "Remove from wishlist" : "Add to wishlist"} aria-pressed={active} onClick={(e) => void toggle(e)} className={`inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e7e1d8] bg-white/90 text-sm shadow-sm transition hover:border-[#C9A24B] ${active ? "text-red-600" : "text-stone-500"} ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8"><path d="M12 21s-6.7-4.35-9.33-7.02A5.5 5.5 0 1 1 12 6.34a5.5 5.5 0 1 1 9.33 7.64C18.7 16.65 12 21 12 21Z"/></svg>
    </button>
  );
}

export function WishlistMerge() {
  useEffect(() => {
    const ids = readIds();
    if (ids.length === 0) return;
    (async () => {
      try {
        const res = await fetch("/api/account/wishlist/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productIds: ids }) });
        if (res.ok) { writeIds([]); }
      } catch {}
    })();
  }, []);
  return null;
}
