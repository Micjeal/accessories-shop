import Link from "next/link";
import type { ReactNode } from "react";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getStoreSettings } from "@/lib/settings";
import { LogoutButton } from "@/components/logout-button";
import { SearchForm } from "@/components/search-form";
import { CartLink } from "@/components/cart-link";

function Brand({ name, tagline, logoUrl }: { name: string; tagline?: string | null; logoUrl?: string | null }) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0] ?? "Accessories";
  const rest = parts.slice(1).join(" ");
  return (
    <Link href="/" className="group inline-flex items-center gap-3 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A24B]/40">
      {logoUrl ? (
        <img src={logoUrl} alt={name} className="h-9 w-9 rounded-full object-cover ring-1 ring-[#C9A24B]/30" />
      ) : (
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0A0A0A] text-sm font-semibold tracking-[0.08em] text-[#C9A24B] ring-1 ring-[#C9A24B]/30">
          {name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <span className="leading-none">
        <span className="block font-serif text-xl tracking-tight text-[#0A0A0A] sm:text-[1.35rem]">
          {first}{rest ? <> <span className="text-[#9a7a32]">{rest}</span></> : null}
        </span>
        <span className="mt-1 hidden text-[10px] font-semibold uppercase tracking-[0.28em] text-stone-500 sm:block">
          {tagline || "Kampala � Uganda"}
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
}: {
  children: ReactNode;
  categories: { name: string; slug: string }[];
  storeName: string;
  tagline?: string | null;
  logoUrl?: string | null;
  announcement?: string | null;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#e7e1d8]/90 bg-[#FAF7F2]/92 backdrop-blur-md">
      {announcement ? <div className="border-b border-[#eadcae] bg-[#FBF6E8] px-4 py-2 text-center text-xs font-medium text-[#7a5a1a]">{announcement}</div> : null}
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-center gap-3 py-3 sm:gap-5 sm:py-4">
          <Brand name={storeName} tagline={tagline} logoUrl={logoUrl} />

          <div className="hidden flex-1 justify-center px-4 md:flex">
            <SearchForm id="header-search" className="max-w-md" placeholder="Search watches, bags, accessories..." />
          </div>

          <nav className="ml-auto flex items-center gap-2 sm:gap-3" aria-label="Main navigation">
            {children}
          </nav>
        </div>

        <div className="pb-3 md:hidden">
          <SearchForm id="header-search-mobile" placeholder="Search accessories..." />
        </div>

        {categories.length > 0 ? (
          <div className="hidden border-t border-[#e7e1d8] md:block">
            <nav aria-label="Categories" className="flex items-center gap-6 overflow-x-auto py-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-stone-500">
              <Link href="/" className="whitespace-nowrap transition-colors hover:text-[#0A0A0A]">
                Home
              </Link>
              <Link href="/search" className="whitespace-nowrap transition-colors hover:text-[#0A0A0A]">
                Shop all
              </Link>
              {categories.slice(0, 6).map((category) => (
                <Link
                  key={category.slug}
                  href={`/category/${category.slug}`}
                  className="whitespace-nowrap transition-colors hover:text-[#0A0A0A]"
                >
                  {category.name}
                </Link>
              ))}
            </nav>
          </div>
        ) : null}
      </div>
    </header>
  );
}

export async function Header() {
  const [user, categories, settings] = await Promise.all([
    getCurrentUser(),
    prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { name: true, slug: true },
    }).catch(() => []),
    getStoreSettings().catch(() => null),
  ]);
  const showAdmin =
    user !== null && user.role.name !== "CUSTOMER" && hasPermission(user, "order:view");
  const storeName = settings?.storeName || "Accessories Shop";
  const tagline = settings?.tagline;
  const logoUrl = settings?.logoUrl;
  const announcement = settings?.announcementActive ? settings?.announcement : null;

  return (
    <HeaderShell categories={categories} storeName={storeName} tagline={tagline} logoUrl={logoUrl} announcement={announcement}>
      <Link
        href="/"
        className="hidden rounded-full px-3 py-2 text-sm text-stone-600 transition-colors hover:text-[#0A0A0A] lg:inline-flex"
      >
        Home
      </Link>
      {user ? (
        <>
          {showAdmin ? (
            <Link
              href="/admin"
              className="hidden rounded-full px-3 py-2 text-sm text-stone-600 transition-colors hover:text-[#0A0A0A] sm:inline-flex"
            >
              Admin
            </Link>
          ) : null}
          <Link
            href="/account/orders"
            className="hidden rounded-full px-3 py-2 text-sm text-stone-600 transition-colors hover:text-[#0A0A0A] lg:inline-flex"
          >
            My Orders
          </Link>
          <Link
            href="/account/orders"
            className="hidden max-w-[10rem] truncate text-sm font-medium text-[#0A0A0A] md:inline"
            title={user.name}
          >
            {user.name}
          </Link>
          <div className="hidden sm:block">
            <LogoutButton />
          </div>
        </>
      ) : (
        <>
          <Link
            href="/login"
            className="hidden rounded-full px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:text-[#0A0A0A] sm:inline-flex"
          >
            Login
          </Link>
          <Link
            href="/register"
            className="hidden h-10 items-center justify-center rounded-full bg-[#0A0A0A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#2a2520] sm:inline-flex"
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
    <HeaderShell categories={[]} storeName="Accessories Shop" tagline="Kampala � Uganda">
      <Link href="/" className="hidden rounded-full px-3 py-2 text-sm text-stone-600 lg:inline-flex">
        Home
      </Link>
      <CartLink />
      <span className="hidden h-10 w-24 animate-pulse rounded-full bg-[#e9e2d8] sm:block" aria-hidden="true" />
    </HeaderShell>
  );
}