"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useCart } from "@/lib/cart";
import { useRouter } from "next/navigation";

type Props = {
  name: string;
  email: string;
};

const items = [
  { href: "/account/profile", label: "Profile", icon: "user" },
  { href: "/account/orders", label: "My Orders", icon: "orders" },
  { href: "/account/addresses", label: "Addresses", icon: "address" },
  { href: "/account/wishlist", label: "Wishlist", icon: "heart" },
  { href: "/account/settings", label: "Settings", icon: "settings" },
] as const;

function Icon({ name }: { name: typeof items[number]["icon"] }) {
  const cls = "h-4 w-4 text-stone-500";
  switch (name) {
    case "user": return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>;
    case "orders": return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M6 7V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2"/><path d="M3 7h18v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/><path d="M9 11h6"/></svg>;
    case "address": return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10Z"/><circle cx="12" cy="11" r="2.5"/></svg>;
    case "heart": return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 21s-6.7-4.35-9.33-7.02A5.5 5.5 0 1 1 12 6.34a5.5 5.5 0 1 1 9.33 7.64C18.7 16.65 12 21 12 21Z"/></svg>;
    case "settings": return <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M19 12a7 7 0 0 0-.1-1l2.1-1.6-2-3.4-2.4 1a7 7 0 0 0-1.7-1l-.3-2.6H9.4L9 6a7 7 0 0 0-1.7 1l-2.4-1-2 3.4L5 11a7 7 0 0 0 0 2l-2.1 1.6 2 3.4 2.4-1c.5.4 1.1.8 1.7 1l.4 2.6h5.2l.3-2.6c.6-.2 1.2-.6 1.7-1l2.4 1 2-3.4L18.9 13c.1-.3.1-.7.1-1Z"/></svg>;
  }
}

export function AccountDropdown({ name, email }: Props) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const { clearCart } = useCart();
  const firstName = name.trim().split(/\s+/)[0] || "Account";
  const initial = (name.trim()[0] || "A").toUpperCase();

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, []);

  async function handleLogout() {
    setPending(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    finally {
      clearCart();
      try { localStorage.removeItem("accessories-shop:cart:v1"); } catch {}
      try { localStorage.removeItem("wishlist_product_ids"); } catch {}
      setPending(false);
      setOpen(false);
      router.replace("/");
      router.refresh();
    }
  }

  return (
    <div className="relative hidden sm:block" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex h-10 items-center gap-2.5 rounded-full border border-[#E8E2D5] bg-[#FAF7F0] px-2.5 pr-3 text-sm text-[#0D0C0A] transition hover:border-[#cfc3a8] hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A24B]/40"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0D0C0A] text-[11px] font-semibold text-[#E7D39A]">{initial}</span>
        <span className="max-w-[8rem] truncate font-medium">{firstName}</span>
        <svg className={`h-4 w-4 text-stone-500 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>

      {open ? (
        <div role="menu" aria-label="Account menu" className="absolute right-0 top-[calc(100%+0.75rem)] z-50 w-[19rem] rounded-2xl border border-[#E8E2D5] bg-white p-2 shadow-[0_18px_50px_rgba(10,10,10,0.10)]">
          <div className="px-3 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8B7332]">Account</p>
            <p className="mt-2 truncate text-sm text-stone-600" title={email}>{email}</p>
          </div>
          <div className="my-1 h-px bg-[#EFEAE1]" />
          <div className="py-1">
            {items.map((item) => (
              <Link key={item.href} href={item.href} role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-stone-700 transition hover:bg-[#FAF7F0] hover:text-[#0D0C0A]">
                <Icon name={item.icon} />
                {item.label}
              </Link>
            ))}
          </div>
          <div className="my-1 h-px bg-[#EFEAE1]" />
          <button type="button" role="menuitem" onClick={() => void handleLogout()} disabled={pending} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-stone-700 transition hover:bg-[#FAF7F0] hover:text-[#0D0C0A] disabled:opacity-60">
            <svg className="h-4 w-4 text-stone-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>
            {pending ? "Logging out..." : "Log out"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
