"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoutButton } from "@/components/logout-button";

const items = [
  { href: "/account/profile", label: "Profile" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/wishlist", label: "Wishlist" },
];

export function AccountNav({ email }: { email: string }) {
  const pathname = usePathname();
  return (
    <>
      {/* Mobile pills */}
      <div className="mb-6 md:hidden">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex h-10 shrink-0 items-center rounded-full px-4 text-sm font-medium transition ${
                  active
                    ? "bg-[#0D0C0A] text-white"
                    : "border border-[#E8E2D5] bg-white text-stone-700 hover:border-[#8B7332]/40"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-[#E8E2D5] bg-white px-4 py-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-500">Signed in</p>
            <p className="truncate text-sm text-[#0D0C0A]">{email}</p>
          </div>
          <LogoutButton className="h-9 shrink-0 px-3 text-xs" />
        </div>
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden md:block">
        <div className="sticky top-24 rounded-[20px] border border-[#E8E2D5] bg-white p-4 shadow-sm">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">My account</p>
          <nav className="mt-4 space-y-1" aria-label="Account navigation">
            {items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                    active ? "bg-[#FAF7F0] text-[#0D0C0A]" : "text-stone-600 hover:bg-[#FAF7F0] hover:text-[#0D0C0A]"
                  }`}
                >
                  <span
                    className={`h-5 w-0.5 rounded-full transition ${
                      active ? "bg-[#8B7332]" : "bg-transparent group-hover:bg-[#E8E2D5]"
                    }`}
                  />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-6 border-t border-[#E8E2D5] px-3 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">Logged in as</p>
            <p className="mt-2 break-words text-sm text-[#0D0C0A]">{email}</p>
            <p className="mt-1 text-xs text-stone-500">Kampala, Uganda</p>
            <div className="mt-4">
              <LogoutButton className="w-full" />
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
