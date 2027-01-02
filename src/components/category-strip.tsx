"use client";

import Link from "next/link";
import { useRef, type MouseEvent } from "react";

type Cat = { name: string; slug: string };
type ExtraLink = { label: string; href: string };

export function CategoryStrip({ categories, extraLinks = [] }: { categories: Cat[]; extraLinks?: ExtraLink[] }) {
  const ref = useRef<HTMLElement | null>(null);
  const state = useRef({ active: false, startX: 0, scrollLeft: 0, dragging: false });

  const onMouseDown = (e: MouseEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const el = ref.current;
    if (!el) return;
    state.current = { active: true, startX: e.pageX, scrollLeft: el.scrollLeft, dragging: false };
  };
  const onMouseMove = (e: MouseEvent<HTMLElement>) => {
    const el = ref.current;
    const s = state.current;
    if (!el || !s.active) return;
    const dx = e.pageX - s.startX;
    if (Math.abs(dx) > 6) {
      s.dragging = true;
      el.scrollLeft = s.scrollLeft - dx;
      e.preventDefault();
    }
  };
  const end = () => { state.current.active = false; };
  const onClickCapture = (e: MouseEvent<HTMLElement>) => {
    if (state.current.dragging) {
      e.preventDefault();
      e.stopPropagation();
      state.current.dragging = false;
    }
  };

  return (
    <nav
      ref={ref}
      aria-label="Categories"
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={end}
      onMouseLeave={end}
      onClickCapture={onClickCapture}
      className="flex min-w-0 flex-1 items-center gap-x-6 gap-y-2 overflow-x-auto text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-600 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ cursor: "grab" }}
    >
      <Link href="/search?sort=newest" draggable={false} className="whitespace-nowrap transition-colors hover:text-[#0D0C0A]">New Arrivals</Link>
      <Link href="/search" draggable={false} className="whitespace-nowrap transition-colors hover:text-[#0D0C0A]">Best Sellers</Link>
      {categories.slice(0, 6).map((category) => (
        <Link key={category.slug} href={`/category/${category.slug}`} draggable={false} className="whitespace-nowrap transition-colors hover:text-[#0D0C0A]">
          {category.name}
        </Link>
      ))}
      {extraLinks.map((link) => (
        <Link key={`${link.href}-${link.label}`} href={link.href} draggable={false} className="whitespace-nowrap transition-colors hover:text-[#8B7332]">
          {link.label}
        </Link>
      ))}
      <Link href="/search?maxPrice=100000" draggable={false} className="whitespace-nowrap transition-colors hover:text-[#8B7332]">Today&apos;s Deals</Link>
      <Link href="/account/orders" draggable={false} className="hidden whitespace-nowrap transition-colors hover:text-[#0D0C0A] xl:inline-flex">Customer Service</Link>
    </nav>
  );
}
