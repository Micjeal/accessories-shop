"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";

function NavIcon({ name, active }: { name: "home" | "search" | "cart" | "account"; active: boolean }) {
  const cls = `h-5 w-5 ${active ? "text-[#C9A24B]" : "text-stone-500"}`;
  switch (name) {
    case "home":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M3 10.5 12 3l9 7.5" /><path d="M5.5 9.8V21h13V9.8" />
        </svg>
      );
    case "search":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
        </svg>
      );
    case "cart":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M6 8V6a6 6 0 1 1 12 0v2" /><path d="M3 8h18l-1 13H4L3 8Z" />
        </svg>
      );
    case "account":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M20 21a8 8 0 0 0-16 0" /><circle cx="12" cy="8" r="4" />
        </svg>
      );
  }
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const { totalItems, hydrated } = useCart();
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin" })
      .then((r) => { if (!cancelled) setAuthed(r.ok); })
      .catch(() => { if (!cancelled) setAuthed(false); });
    return () => { cancelled = true; };
  }, [pathname]);

  // Hide on admin pages (admin has its own shell).
  if (pathname.startsWith("/admin")) return null;

  const accountHref = authed ? "/account/profile" : "/login";
  const accountLabel = authed ? "Account" : "Sign in";

  const items = [
    { href: "/", label: "Home", icon: "home" as const, active: pathname === "/" },
    { href: "/search", label: "Browse", icon: "search" as const, active: pathname === "/search" || pathname.startsWith("/category/") || pathname.startsWith("/product/") },
    { href: "/cart", label: "Cart", icon: "cart" as const, active: pathname === "/cart" || pathname === "/checkout", badge: mounted && hydrated ? totalItems : 0 },
    { href: accountHref, label: accountLabel, icon: "account" as const, active: pathname.startsWith("/account") || pathname === "/login" || pathname === "/register" },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[#e7e1d8] bg-[#FAF7F2]/96 backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto grid max-w-lg grid-cols-4 px-2">
        {items.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className={`relative flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium transition-colors ${
              item.active ? "text-[#0A0A0A]" : "text-stone-500 hover:text-stone-800"
            }`}
          >
            <span className="relative">
              <NavIcon name={item.icon} active={item.active} />
              {item.icon === "cart" && item.badge > 0 ? (
                <span className="absolute -right-2 -top-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-[#C9A24B] px-1 py-0.5 text-[9px] font-bold leading-none text-[#0A0A0A]">
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              ) : null}
            </span>
            <span>{item.label}</span>
            {item.active ? <span className="absolute top-1.5 h-1 w-1 rounded-full bg-[#C9A24B]" /> : null}
          </Link>
        ))}
      </div>
    </nav>
  );
}