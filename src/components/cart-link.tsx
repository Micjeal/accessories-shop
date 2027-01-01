"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";

export function CartLink({ className = "" }: { className?: string }) {
  const { totalItems, hydrated } = useCart();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const showBadge = mounted && hydrated && totalItems > 0;
  const label = showBadge
    ? `Cart, ${totalItems} ${totalItems === 1 ? "item" : "items"}`
    : "Cart";

  return (
    <Link
      href="/cart"
      aria-label={label}
      data-cart-link="true"
      className={`relative inline-flex h-10 items-center gap-2 rounded-full border border-[#d8d0c2] bg-white/70 px-4 text-sm font-medium text-[#0A0A0A] transition-colors hover:border-[#C9A24B] hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A24B]/40 ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4"
      >
        <path d="M6 8V6a6 6 0 1 1 12 0v2" />
        <path d="M3 8h18l-1 13H4L3 8Z" />
      </svg>
      <span>Cart</span>
      {showBadge ? (
        <span
          data-cart-count={totalItems}
          className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#C9A24B] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#0A0A0A]"
        >
          {totalItems > 99 ? "99+" : totalItems}
        </span>
      ) : null}
    </Link>
  );
}
