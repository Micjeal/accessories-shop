"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { WishlistMerge } from "@/components/wishlist-button";

/**
 * Hides storefront chrome (header, footer, mobile bottom nav) on /admin/*
 * routes. Admin pages render only their own black sidebar + admin header.
 * Providers stay mounted in the root layout, so cart/auth still work.
 */
export function StorefrontChrome({
  header,
  footer,
  mobileNav,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  mobileNav: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");

  if (isAdmin) {
    return <main className="flex flex-1 flex-col">{children}</main>;
  }

  return (
    <>
      {header}
      <WishlistMerge />
      <main className="flex flex-1 flex-col pb-20 md:pb-0">{children}</main>
      {footer}
      {mobileNav}
    </>
  );
}
