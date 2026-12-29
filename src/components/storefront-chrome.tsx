"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { WishlistMerge } from "@/components/wishlist-button";

export function StorefrontTopChrome({ header }: { header: ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;
  return <>{header}<WishlistMerge /></>;
}

export function StorefrontBottomChrome({ footer, mobileNav }: { footer: ReactNode; mobileNav: ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;
  return <>{footer}{mobileNav}</>;
}
