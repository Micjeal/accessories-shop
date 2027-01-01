"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { isPlaceholderImageUrl } from "@/lib/format";

type Category = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
};

export function CategoryCarousel({ categories }: { categories: Category[] }) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const pausedRef = useRef(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pauseBriefly = (ms = 2500) => {
    pausedRef.current = true;
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => { pausedRef.current = false; }, ms);
  };

  const update = () => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft < max - 4);
  };

  useEffect(() => {
    update();
    const el = trackRef.current;
    if (!el) return;
    const onScroll = () => update();
    el.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro.disconnect();
    };
  }, [categories.length]);

  const scrollByCards = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    pauseBriefly(3500);
    el.scrollBy({ left: dir * Math.max(280, el.clientWidth * 0.75), behavior: "smooth" });
  };

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduce) return;
    const id = setInterval(() => {
      const el = trackRef.current;
      if (!el || pausedRef.current) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 4) return;
      if (el.scrollLeft >= max - 4) {
        el.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        el.scrollBy({ left: Math.max(260, Math.min(320, el.clientWidth * 0.28)), behavior: "smooth" });
      }
    }, 2800);
    return () => { clearInterval(id); if (resumeTimer.current) clearTimeout(resumeTimer.current); };
  }, [categories.length]);

  return (
    <section id="categories" className="mx-auto max-w-7xl overflow-x-clip px-4 pb-14 sm:px-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">BROWSE BY CATEGORY</p>
          <div className="mt-3 flex items-center gap-3">
            <h2 className="font-[family-name:var(--font-cormorant)] text-3xl font-medium tracking-tight text-[#0D0C0A] sm:text-4xl">Shop by collection</h2>
            <Link href="/search" aria-label="View all collections" className="mt-1 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E8E2D5] bg-white text-stone-600 transition hover:border-[#8B7332]/40 hover:text-[#0D0C0A]">
              <span aria-hidden="true">›</span>
            </Link>
          </div>
        </div>
        <Link href="/search" className="hidden text-sm font-medium text-[#0D0C0A] underline decoration-[#8B7332] decoration-2 underline-offset-4 sm:inline-flex">
          View all collections &rarr;
        </Link>
      </div>

      <div className="relative mt-8" onMouseEnter={() => { pausedRef.current = true; }} onMouseLeave={() => { pausedRef.current = false; }} onFocusCapture={() => { pausedRef.current = true; }} onBlurCapture={() => { pausedRef.current = false; }} onTouchStart={() => pauseBriefly(3500)}>
        {canLeft ? (
          <button
            type="button"
            aria-label="Scroll categories left"
            onClick={() => scrollByCards(-1)}
            className="absolute left-2 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#E8E2D5] bg-white/95 text-[#0D0C0A] shadow-[0_8px_24px_rgba(10,10,10,0.10)] backdrop-blur-sm transition hover:border-[#8B7332]/40 hover:bg-[#FAF7F0] md:inline-flex"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
          </button>
        ) : null}
        {canRight ? (
          <button
            type="button"
            aria-label="Scroll categories right"
            onClick={() => scrollByCards(1)}
            className="absolute right-2 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#E8E2D5] bg-white/95 text-[#0D0C0A] shadow-[0_8px_24px_rgba(10,10,10,0.10)] backdrop-blur-sm transition hover:border-[#8B7332]/40 hover:bg-[#FAF7F0] md:inline-flex"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
          </button>
        ) : null}

        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/category/${category.slug}`}
              className="group relative flex min-h-[220px] w-[78vw] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-2xl border border-[#E8E2D5] bg-[#EAE3D8] p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(10,10,10,0.08)] sm:w-[240px] sm:min-h-[250px] lg:w-[280px]"
            >
              {category.imageUrl && !isPlaceholderImageUrl(category.imageUrl) ? (
                <img
                  src={category.imageUrl}
                  alt={category.name}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0C0A]/72 via-[#0D0C0A]/20 to-transparent" />
              <div className="relative">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#eadcae]">Category</p>
                <h3 className="mt-2 font-[family-name:var(--font-cormorant)] text-2xl leading-tight text-white">{category.name}</h3>
                <span className="mt-3 inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-white/85">
                  Shop now <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">&rarr;</span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

