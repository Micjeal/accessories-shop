"use client";

import { useState } from "react";
import { useCart } from "@/lib/cart";

function flyToCart(from: HTMLElement) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const carts = Array.from(document.querySelectorAll<HTMLElement>('[data-cart-link="true"]'));
  const cart = carts.find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
  }) ?? carts[0];
  if (!cart) return;
  const a = from.getBoundingClientRect();
  const b = cart.getBoundingClientRect();
  const startX = a.left + a.width / 2;
  const startY = a.top + a.height / 2;
  const endX = b.left + Math.min(24, b.width / 2);
  const endY = b.top + b.height / 2;

  const dot = document.createElement("span");
  dot.style.position = "fixed";
  dot.style.left = `${startX - 10}px`;
  dot.style.top = `${startY - 10}px`;
  dot.style.width = "20px";
  dot.style.height = "20px";
  dot.style.borderRadius = "9999px";
  dot.style.background = "linear-gradient(135deg, #C9A24B, #8B7332)";
  dot.style.boxShadow = "0 8px 20px rgba(13,12,10,0.28)";
  dot.style.zIndex = "9999";
  dot.style.pointerEvents = "none";
  document.body.appendChild(dot);

  const midX = (startX + endX) / 2;
  const midY = Math.min(startY, endY) - 120;
  const anim = dot.animate(
    [
      { transform: "translate(0,0) scale(1)", opacity: 1, offset: 0 },
      { transform: `translate(${(midX - startX) * 0.6}px, ${midY - startY}px) scale(1.05)`, opacity: 0.95, offset: 0.45 },
      { transform: `translate(${endX - startX}px, ${endY - startY}px) scale(0.25)`, opacity: 0.25, offset: 1 },
    ],
    { duration: 750, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }
  );
  anim.onfinish = () => dot.remove();
  anim.oncancel = () => dot.remove();

  cart.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.18)" },
      { transform: "scale(1)" },
    ],
    { duration: 320, delay: 560, easing: "ease-out" }
  );
}

export function QuickAddButton({
  variantId,
  productId,
  productName,
  variantLabel,
  price,
  imageUrl,
  disabled,
}: {
  variantId: string;
  productId: string;
  productName: string;
  variantLabel: string;
  price: number;
  imageUrl: string;
  disabled?: boolean;
}) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={disabled ? "Out of stock" : `Add ${productName} to cart`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (disabled) return;
        addItem({ variantId, productId, productName, variantLabel, price, imageUrl, quantity: 1 });
        flyToCart(e.currentTarget);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 900);
      }}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border shadow-sm transition ${
        disabled
          ? "cursor-not-allowed border-[#e7e1d8] bg-white/70 text-stone-300"
          : added
            ? "border-[#0D0C0A] bg-[#0D0C0A] text-white"
            : "border-[#d8cdb8] bg-white/95 text-[#0D0C0A] hover:border-[#8B7332] hover:text-[#8B7332]"
      }`}
    >
      {added ? (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m5 12 4 4 10-8"/></svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 5v14M5 12h14"/></svg>
      )}
    </button>
  );
}
