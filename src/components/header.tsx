import Link from "next/link";
import type { ReactNode } from "react";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getNavCategories } from "@/lib/catalog";
import { getLiveAnnouncement, getStoreSettings, type NavLink } from "@/lib/settings";
import { AccountDropdown } from "@/components/account-dropdown";
import { SearchForm } from "@/components/search-form";
import { CartLink } from "@/components/cart-link";
import { NavDrawer } from "@/components/nav-drawer";
import { CategoryStrip } from "@/components/category-strip";
import { StoreLogo } from "@/components/store-logo";

function dedupeCategories(categories: { name: string; slug: string }[]) {
  const seen = new Set<string>();
  const out: { name: string; slug: string }[] = [];
  for (const c of categories) {
    const name = c.name.replace(/\s+/g, " ").trim();
    const isNumberedCollection = /\bcollection\s+\d+\b/i.test(name) || /\b\d{2,}\b/.test(name) && /collection/i.test(name);
    const key = name.toLowerCase();
    if (isNumberedCollection || seen.has(key)) continue;
    seen.add(key);
    out.push({ name, slug: c.slug });
  }
  return out;
}

function Brand({ name, tagline, logoUrl }: { name: string; tagline?: string | null; logoUrl?: string | null }) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0] ?? "Accessories";
  const rest = parts.slice(1).join(" ");
  const safeTagline = (tagline || "Kampala • Uganda").replace(/���/g, "•");
  return (
    <Link href="/" className="group inline-flex items-center gap-3 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A24B]/40">
            <StoreLogo src={logoUrl} alt={name} className="h-10 w-10 rounded-full object-cover ring-1 ring-[#C9A24B]/25 bg-white" fallbackClassName="flex h-10 w-10 items-center justify-center rounded-full bg-[#0D0C0A] text-sm font-semibold tracking-[0.08em] text-[#C9A24B] ring-1 ring-[#C9A24B]/30" />
      <span className="leading-none">
        <span className="block font-[family-name:var(--font-cormorant)] text-[1.7rem] font-medium tracking-tight text-[#0D0C0A] sm:text-[2rem]">
          {first}{rest ? <> <span className="text-[#8B7332]">{rest}</span></> : null}
        </span>
        <span className="mt-1 hidden text-[10px] font-semibold uppercase tracking-[0.28em] text-stone-500 sm:block">
          {safeTagline}
        </span>
      </span>
    </Link>
  );
}

function HeaderShell({
  children,
  categories,
  storeName,
  tagline,
  logoUrl,
  announcement,
  deliverLabel,
  userName,
  isLoggedIn,
  navLinks = [],
}: {
  children: ReactNode;
  categories: { name: string; slug: string }[];
  storeName: string;
  tagline?: string | null;
  logoUrl?: string | null;
  announcement?: string | null;
  deliverLabel: string;
  userName?: string | null;
  isLoggedIn: boolean;
  navLinks?: NavLink[];
}) {
  const navCategories = dedupeCategories(categories).slice(0, 8);
  return (
    <header className="sticky top-0 z-40 border-b border-[#e7e1d8]/90 bg-[#FAF7F0]/95 backdrop-blur-md">
      {announcement ? <div className="border-b border-[#eadcae] bg-[#FBF6E8] px-4 py-2 text-center text-xs font-medium text-[#7a5a1a]">{announcement}</div> : null}
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 py-3 sm:gap-4 sm:py-4">
          <Brand name={storeName} tagline={tagline} logoUrl={logoUrl} />

          <Link href="/account/addresses" className="hidden shrink-0 items-center gap-2 rounded-full border border-[#E8E2D5] bg-white px-3 py-2 text-left transition hover:border-[#cfc3a8] lg:inline-flex">
            <svg className="h-4 w-4 text-[#8B7332]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10Z"/><circle cx="12" cy="11" r="2.5"/></svg>
            <span className="leading-none">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-500">Deliver to</span>
              <span className="mt-1 block max-w-[10rem] truncate text-xs font-medium text-[#0D0C0A]">{deliverLabel}</span>
            </span>
          </Link>

          <div className="hidden min-w-0 flex-1 justify-center px-2 md:flex">
            <SearchForm id="header-search" className="max-w-2xl" placeholder="Search accessories, bags, watches..." showButton />
          </div>

          <nav className="ml-auto flex items-center gap-2 sm:gap-3" aria-label="Main navigation">
            {children}
          </nav>
        </div>

        <div className="min-w-0 pb-3 md:hidden">
          <SearchForm id="header-search-mobile" placeholder="Search accessories..." showButton />
        </div>

        <div className="border-t border-[#e7e1d8]">
          <div className="flex items-center gap-3 py-3">
            <NavDrawer categories={navCategories} extraLinks={navLinks} userName={userName} isLoggedIn={isLoggedIn} />
            <CategoryStrip categories={navCategories} extraLinks={navLinks} />
          </div>
        </div>
      </div>
    </header>
  );
}

export async function Header() {
  const [user, categories, settings] = await Promise.all([
    getCurrentUser(),
    getNavCategories().catch(() => []),
    getStoreSettings().catch(() => null),
  ]);
  const defaultAddress = user
    ? await prisma.address.findFirst({ where: { userId: user.id, isDefault: true }, select: { city: true, area: true } }).catch(() => null)
    : null;
  const showAdmin =
    user !== null && user.role.name !== "CUSTOMER" && hasPermission(user, "order:view");
  const storeName = settings?.storeName || "Accessories Shop";
  const tagline = settings?.tagline;
  const logoUrl = settings?.logoUrl || "/icons/logo/access-logo.jpeg";
  const announcement = settings ? getLiveAnnouncement(settings) : null;
  const navLinks = settings?.navLinks ?? [];
  const deliverLabel = defaultAddress?.city ? [defaultAddress.city, defaultAddress.area].filter(Boolean).join(", ") : "Kampala, Uganda";

  return (
    <HeaderShell categories={categories} storeName={storeName} tagline={tagline} logoUrl={logoUrl} announcement={announcement} deliverLabel={deliverLabel} userName={user?.name} isLoggedIn={Boolean(user)} navLinks={navLinks}>
      <Link
        href="/"
        className="hidden rounded-full px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:text-[#0D0C0A] lg:inline-flex"
      >
        Home
      </Link>
      {user ? (
        <>
          {showAdmin ? (
            <Link
              href="/admin"
              className="hidden rounded-full px-3 py-2 text-sm text-stone-600 transition-colors hover:text-[#0D0C0A] sm:inline-flex"
            >
              Admin
            </Link>
          ) : null}
          <AccountDropdown name={user.name} email={user.email} />
        </>
      ) : (
        <>
          <Link
            href="/login"
            className="hidden rounded-full px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:text-[#0D0C0A] sm:inline-flex"
          >
            Login
          </Link>
          <Link
            href="/register"
            className="hidden h-10 items-center justify-center rounded-full bg-[#0D0C0A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#2a2520] sm:inline-flex"
          >
            Register
          </Link>
        </>
      )}
      <CartLink />
    </HeaderShell>
  );
}

export function HeaderFallback() {
  return (
    <HeaderShell categories={[]} storeName="Accessories Shop" tagline="Kampala • Uganda" logoUrl="/icons/logo/access-logo.jpeg" deliverLabel="Kampala, Uganda" userName={null} isLoggedIn={false}>
      <Link href="/" className="hidden rounded-full px-3 py-2 text-sm font-medium text-stone-700 lg:inline-flex">
        Home
      </Link>
      <CartLink />
      <span className="hidden h-10 w-24 animate-pulse rounded-full bg-[#e9e2d8] sm:block" aria-hidden="true" />
    </HeaderShell>
  );
}
