"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AdminNav, type AdminNavItem } from "@/components/admin/admin-nav";
import { LogoutButton } from "@/components/logout-button";
import { StoreLogo } from "@/components/store-logo";

type AdminShellProps = {
  items: AdminNavItem[];
  manageItems: AdminNavItem[];
  userName: string;
  userRole: string;
  canCreateProduct: boolean;
  pendingOrdersCount: number;
  logoUrl?: string | null;
  storeName?: string;
  children: ReactNode;
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "U") + (parts[1]?.[0] ?? "")).toUpperCase();
}

export function AdminShell({
  items,
  manageItems,
  userName,
  userRole,
  canCreateProduct,
  pendingOrdersCount,
  logoUrl,
  storeName = "Accessories Shop",
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("admin_sidebar_collapsed");
      if (saved === "1") setCollapsed(true);
    } catch {}
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem("admin_sidebar_collapsed", collapsed ? "1" : "0");
    } catch {}
  }, [collapsed]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const sidebarWidth = collapsed ? "lg:w-[76px]" : "lg:w-[260px]";

  const sidebarContent = (isMobile: boolean) => (
    <>
      <div className={`flex shrink-0 items-center ${collapsed && !isMobile ? "justify-center px-0" : "gap-3 px-2"}`}>
        {logoUrl ? (
          <img src={logoUrl} alt={storeName} className="h-10 w-10 shrink-0 rounded-xl object-cover bg-white ring-1 ring-[#C9A24B]/35" />
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C9A24B] text-sm font-bold text-[#0A0A0A] shadow-[0_0_0_1px_rgba(201,162,75,0.35)]">
            {storeName.slice(0, 2).toUpperCase()}
          </div>
        )}
        {(!collapsed || isMobile) ? (
          <div className="min-w-0">
            <p className="font-serif text-[15px] font-semibold uppercase tracking-[0.18em] text-white">{storeName.split(/s+/)[0] || "Accessories"}</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-[0.2em] text-stone-500">Admin</span>
              <span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.14em] text-stone-400">v1.0</span>
            </div>
          </div>
        ) : null}
        {isMobile ? (
          <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu" className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-stone-300 hover:text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </button>
        ) : null}
      </div>

      {(!collapsed || isMobile) ? (
        <form action="/admin/products" method="get" className="mt-7 shrink-0">
          <label htmlFor={isMobile ? "admin-mobile-search" : "admin-sidebar-search"} className="sr-only">Quick search</label>
          <div className="relative">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
            </svg>
            <input
              id={isMobile ? "admin-mobile-search" : "admin-sidebar-search"}
              name="q"
              type="search"
              placeholder="Quick search..."
              className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] pl-9 pr-3 text-sm text-white placeholder:text-stone-500 outline-none transition focus:border-[#C9A24B]/60 focus:ring-2 focus:ring-[#C9A24B]/20"
            />
          </div>
        </form>
      ) : (
        <Link href="/admin/products" title="Search products" className="mt-7 flex h-10 w-10 items-center justify-center self-center rounded-xl border border-white/10 bg-white/[0.04] text-stone-400 hover:text-white">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <span className="sr-only">Search</span>
        </Link>
      )}

      <AdminNav items={items} manageItems={manageItems} collapsed={collapsed && !isMobile} onNavigate={isMobile ? () => setMobileOpen(false) : undefined} />



      <div className="mt-6 shrink-0 border-t border-white/10 pt-4">
        <div className={`flex items-center ${collapsed && !isMobile ? "justify-center" : "gap-3 px-2"}`}>
          <Link href="/admin/profile" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#C9A24B]/20 text-xs font-semibold text-[#E7D39A] ring-1 ring-[#C9A24B]/40 transition hover:ring-[#C9A24B]/70" title={userName} aria-label={`Open profile for ${userName}`}>
            {initials(userName)}
          </Link>
          {(!collapsed || isMobile) ? (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">{userName}</p>
                <p className="truncate text-[11px] uppercase tracking-[0.14em] text-stone-500">{userRole}</p>
              </div>
              <LogoutButton variant="dark" />
            </>
          ) : null}
        </div>
        {collapsed && !isMobile ? (
          <div className="mt-3 flex justify-center"><LogoutButton variant="dark" /></div>
        ) : null}
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#1a1612]">
      <div className="mx-auto flex min-h-screen max-w-[1800px]">
        {/* Desktop sidebar */}
        <aside className={`sticky top-0 hidden h-dvh shrink-0 flex-col self-start overflow-hidden bg-[#0A0A0A] px-3 py-5 text-white transition-[width] duration-200 ease-out lg:flex ${sidebarWidth}`}>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="absolute right-2 top-5 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-stone-400 hover:text-white"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              {collapsed ? <path d="m9 6 6 6-6 6" /> : <path d="m15 6-6 6 6 6" />}
            </svg>
          </button>
          <div className={`flex min-h-0 flex-1 flex-col ${collapsed ? "mt-10" : ""}`}>{sidebarContent(false)}</div>
        </aside>

        {/* Mobile drawer */}
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
            <button type="button" aria-label="Close menu overlay" className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
            <aside className="absolute inset-y-0 left-0 flex w-[min(86vw,320px)] flex-col overflow-y-auto bg-[#0A0A0A] px-4 py-5 text-white shadow-2xl">
              {sidebarContent(true)}
            </aside>
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile top bar */}
          <div className="flex items-center justify-between gap-3 border-b border-[#e7e1d8] bg-[#F6F3EE] px-4 py-3 lg:hidden">
            <button type="button" onClick={() => setMobileOpen(true)} aria-expanded={mobileOpen} aria-controls="admin-mobile-drawer" aria-label="Open menu" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#ddd5c9] bg-white text-stone-700">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
            </button>
            <div className="flex items-center gap-2">
              {logoUrl ? (
                <img src={logoUrl} alt={storeName} className="h-8 w-8 rounded-lg object-cover bg-white ring-1 ring-[#d8cdb8]" />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#C9A24B] text-[10px] font-bold text-[#0A0A0A]">{storeName.slice(0,2).toUpperCase()}</div>
              )}
              <span className="font-serif text-sm font-semibold uppercase tracking-[0.14em] text-[#0A0A0A]">{storeName.split(/s+/)[0] || "Admin"}</span>
            </div>
            <Link href="/" className="text-xs font-medium text-stone-500 underline decoration-[#d8d0c2] underline-offset-4">Storefront</Link>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
