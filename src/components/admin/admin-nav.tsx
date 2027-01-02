"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: "dashboard" | "orders" | "products" | "users" | "analytics" | "discounts" | "reviews" | "marketing" | "settings" | "roles" | "categories" | "inventory";
  badge?: number;
};

const icons: Record<AdminNavItem["icon"], ReactNode> = {
  dashboard: (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z" />
    </svg>
  ),
  orders: (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M6 7V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2" />
      <path d="M3 7h18l-1 14H4L3 7Z" />
      <path d="M9 11a3 3 0 1 0 6 0" />
    </svg>
  ),
  products: (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 2 3 7l9 5 9-5-9-5Z" />
      <path d="m3 7 9 5 9-5" />
      <path d="M3 7v10l9 5 9-5V7" />
      <path d="M12 12v10" />
    </svg>
  ),
  users: (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  analytics: (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  ),
  discounts: (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M20 12 12 20 4 12V4h8l8 8Z" />
      <circle cx="9" cy="9" r="1" fill="currentColor" stroke="none" />
    </svg>
  ),
  reviews: (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3 14.9 8.9 21.5 9.8 16.8 14.4 17.9 21 12 17.8 6.1 21 7.2 14.4 2.5 9.8 9.1 8.9 12 3Z" />
    </svg>
  ),
  marketing: (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 11v2a2 2 0 0 0 2 2h2l3 5V6L7 11H5a2 2 0 0 0-2 0Z" />
      <path d="M14 9a3 3 0 0 1 0 6M17 6a7 7 0 0 1 0 12" />
    </svg>
  ),
  settings: (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />
      <path d="M19.4 15a1 1 0 0 0 .2 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1 1 0 0 0-1.8.2 1 1 0 0 0-.2.6V21a2 2 0 0 1-4 0v-.1a1 1 0 0 0-1.8-.2 1 1 0 0 0-1.8-.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1 1 0 0 0-.2-1.8 1 1 0 0 0-.6-.2H3a2 2 0 0 1 0-4h.1a1 1 0 0 0 .2-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1 1 0 0 0 1.8-.2 1 1 0 0 0 .2-.6V3a2 2 0 0 1 4 0v.1a1 1 0 0 0 1.8.2 1 1 0 0 0 1.8.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1 1 0 0 0 .2 1.8 1 1 0 0 0 .6.2H21a2 2 0 0 1 0 4h-.1a1 1 0 0 0-.5.2Z" />
    </svg>
  ),
  roles: (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 2 4 5.5V11c0 5.25 3.4 8.9 8 10 4.6-1.1 8-4.75 8-10V5.5L12 2Z" />
      <path d="m9 12 2 2 4-5" />
    </svg>
  ),
  categories: (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />
    </svg>
  ),
  inventory: (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 7l9-4 9 4-9 4-9-4Z" />
      <path d="M3 7v10l9 4 9-4V7" />
      <path d="M12 11v10" />
    </svg>
  ),
};

export function AdminNav({
  items,
  manageItems = [],
  collapsed = false,
  onNavigate,
}: {
  items: AdminNavItem[];
  manageItems?: AdminNavItem[];
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  function renderItem(item: AdminNavItem) {
    const active =
      item.href === "/admin"
        ? pathname === "/admin"
        : pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        title={collapsed ? item.label : undefined}
        onClick={onNavigate}
        className={`group relative flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A24B]/60 ${
          active
            ? "bg-white/[0.07] text-white"
            : "text-stone-400 hover:bg-white/[0.04] hover:text-white"
        } ${collapsed ? "justify-center px-0" : ""}`}
      >
        <span className={`absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full ${active ? "bg-[#C9A24B]" : "bg-transparent"}`} />
        <span className={active ? "text-[#C9A24B]" : "text-stone-500 group-hover:text-stone-300"}>{icons[item.icon]}</span>
        {!collapsed ? <span className="flex-1">{item.label}</span> : <span className="sr-only">{item.label}</span>}
        {!collapsed && typeof item.badge === "number" && item.badge > 0 ? (
          <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#C9A24B] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#0A0A0A]">
            {item.badge}
          </span>
        ) : !collapsed && active ? (
          <span className="h-1.5 w-1.5 rounded-full bg-[#C9A24B]" />
        ) : null}
        {collapsed && typeof item.badge === "number" && item.badge > 0 ? (
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#C9A24B]" aria-label={`${item.badge} pending`} />
        ) : null}
      </Link>
    );
  }

  return (
    <div className="mt-6 flex min-h-0 flex-1 flex-col overflow-y-auto pr-0.5 [scrollbar-color:rgba(255,255,255,0.18)_transparent] [scrollbar-width:thin]">
      <div className={collapsed ? "px-0 text-center" : "px-2"}>
        <p className={`text-[10px] font-semibold uppercase tracking-[0.24em] text-stone-500 ${collapsed ? "sr-only" : ""}`}>Main menu</p>
      </div>
      <nav aria-label="Admin navigation" className={`mt-3 flex flex-col gap-1 ${collapsed ? "px-1" : ""}`}>
        {items.map(renderItem)}
      </nav>

      <div className={`mt-6 ${collapsed ? "px-0" : "px-2"}`}>
        <p className={`text-[10px] font-semibold uppercase tracking-[0.24em] text-stone-500 ${collapsed ? "sr-only" : ""}`}>Manage</p>
        {collapsed ? <div className="mx-auto my-1 h-px w-8 bg-white/10" /> : null}
      </div>
      {manageItems.length > 0 ? (
        <nav aria-label="Admin manage navigation" className={`mt-3 flex flex-col gap-1 ${collapsed ? "px-1" : ""}`}>
          {manageItems.map(renderItem)}
        </nav>
      ) : null}
    </div>
  );
}
