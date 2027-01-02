"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { useCart } from "@/lib/cart";

type Cat = { name: string; slug: string };
type ExtraLink = { label: string; href: string };

export function NavDrawer({ categories, extraLinks = [], userName, isLoggedIn }: { categories: Cat[]; extraLinks?: ExtraLink[]; userName?: string | null; isLoggedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { clearCart } = useCart();
  const name = (userName || "there").trim().split(/\s+/)[0] || "there";

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const prevOverflow = document.body.style.overflow;
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const dept = categories.slice(0, showAll ? 24 : 8);

  const drawer = open ? (
    <div className="fixed inset-0 z-[60]" aria-hidden={!open}>
      <button
        type="button"
        aria-label="Close menu"
        className="fixed inset-0 z-[50] bg-[#0D0C0A]/45 backdrop-blur-[1px]"
        onClick={() => setOpen(false)}
      />
      <aside
        id="main-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Main menu"
        className="fixed inset-y-0 left-0 z-[60] flex w-[340px] max-w-[90vw] flex-col overflow-hidden bg-[#FAF7F0] shadow-[0_20px_60px_rgba(10,10,10,0.28)] animate-[drawerIn_0.3s_ease-out]"
      >
        <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-4 bg-[#0D0C0A] px-5 py-5 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1f1b16] text-sm font-semibold text-[#E7D39A] ring-1 ring-white/10">
              {(name[0] || "J").toUpperCase()}
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#C9A24B]">Accessories Shop</p>
              <p className="mt-1 font-[family-name:var(--font-cormorant)] text-2xl leading-none">Hello, {name}</p>
            </div>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white/80 transition hover:bg-white/10 hover:text-white">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">Digital Content &amp; Collections</p>
            <div className="mt-3 divide-y divide-[#E8E2D5] border-y border-[#E8E2D5]">
              {[
                { href: "/search?sort=newest", label: "New Arrivals" },
                { href: "/search", label: "Best Sellers" },
                { href: "/search?maxPrice=100000", label: "Today's Deals" },
                { href: "/contact", label: "Contact & Support" },
                ...extraLinks,
              ].map((item) => (
                <Link key={item.label} href={item.href} className="flex items-center justify-between gap-4 py-3.5 text-[15px] text-[#0D0C0A] transition hover:text-[#8B7332]">
                  <span className="min-w-0">{item.label}</span>
                  <span aria-hidden="true" className="shrink-0 text-stone-400">›</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">Shop by Department</p>
            <div className="mt-3 divide-y divide-[#E8E2D5] border-y border-[#E8E2D5]">
              {dept.map((category) => (
                <Link key={category.slug} href={`/category/${category.slug}`} className="flex items-center justify-between gap-4 py-3.5 text-[15px] text-[#0D0C0A] transition hover:text-[#8B7332]">
                  <span className="min-w-0 truncate">{category.name}</span>
                  <span aria-hidden="true" className="shrink-0 text-stone-400">›</span>
                </Link>
              ))}
            </div>
            {categories.length > 8 ? (
              <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#0D0C0A] hover:text-[#8B7332]">
                {showAll ? "Show fewer categories" : "See all categories"}
                <span aria-hidden="true" className={`transition-transform ${showAll ? "rotate-180" : ""}`}>▾</span>
              </button>
            ) : null}
          </div>
        </div>

        <div className="sticky bottom-0 z-10 shrink-0 border-t border-[#E8E2D5] bg-[#FAF7F0] px-5 py-4">
          <div className="flex items-center gap-3 text-sm">
            <Link href={isLoggedIn ? "/account/settings" : "/login"} className="font-medium text-[#0D0C0A] hover:text-[#8B7332]">Settings &amp; Account</Link>
            <span className="text-stone-400">•</span>
            {isLoggedIn ? (
              <button type="button" onClick={async () => { try { await fetch("/api/auth/logout", { method: "POST" }); } catch {} clearCart(); try { localStorage.removeItem("accessories-shop:cart:v1"); localStorage.removeItem("wishlist_product_ids"); } catch {} setOpen(false); router.replace("/"); router.refresh(); }} className="text-stone-600 transition hover:text-[#8B7332]">Log out</button>
            ) : (
              <Link href="/login" className="text-stone-600 hover:text-[#8B7332]">Sign in</Link>
            )}
          </div>
        </div>
      </aside>
      <style jsx global>{`@keyframes drawerIn{from{transform:translateX(-100%);opacity:.96}to{transform:translateX(0);opacity:1}}`}</style>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[#E8E2D5] bg-white px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0D0C0A] transition hover:border-[#cfc3a8]"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="main-nav-drawer"
      >
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        ALL
      </button>
      {mounted && drawer ? createPortal(drawer, document.body) : null}
    </>
  );
}
