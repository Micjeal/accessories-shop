import Link from "next/link";
import { getStoreSettings } from "@/lib/settings";
import { getCurrentUser } from "@/lib/auth";
import { NewsletterForm } from "@/components/newsletter-form";

const shopLinks = [
  { href: "/category/watches", label: "Watches" },
  { href: "/category/bags", label: "Bags" },
  { href: "/category/phone-accessories", label: "Phone Accessories" },
  { href: "/category/jewelry", label: "Jewelry" },
  { href: "/search", label: "Search all" },
];

const helpLinks = [
  { href: "/account/orders", label: "My Orders" },
  { href: "/cart", label: "Cart" },
  { href: "/checkout", label: "Checkout" },
];

export async function Footer() {
  const [settings, user] = await Promise.all([
    getStoreSettings().catch(() => null),
    getCurrentUser().catch(() => null),
  ]);
  if (user) return null;
  const storeName = settings?.storeName || "Accessories Shop";
  const tagline = settings?.tagline || "Everyday accessories for Kampala life.";
  const logoUrl = settings?.logoUrl || "/icons/logo/access-logo.jpeg";
  const socials = [
    { href: settings?.facebookUrl, label: "Facebook" },
    { href: settings?.instagramUrl, label: "Instagram" },
    { href: settings?.tiktokUrl, label: "TikTok" },
    { href: settings?.xUrl, label: "X" },
  ].filter((s): s is { href: string; label: string } => !!s.href);

  return (
    <footer className="border-t border-[#e7e1d8] bg-[#F5F0E8]">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:py-16">
        <div className="lg:col-span-1">
          <Link href="/" className="inline-flex items-center gap-3">
            {logoUrl ? (
              <img src={logoUrl} alt={storeName} className="h-9 w-9 rounded-full object-cover ring-1 ring-[#C9A24B]/25 bg-white" />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0A0A0A] text-sm font-semibold text-[#C9A24B]">
                {storeName.slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="font-serif text-xl tracking-tight text-[#0A0A0A]">
              {storeName}
            </span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-6 text-stone-600">
            {tagline}
          </p>
          {settings?.contactPhone || settings?.contactEmail ? (
            <div className="mt-4 space-y-1 text-sm text-stone-600">
              {settings.contactPhone ? <p>{settings.contactPhone}</p> : null}
              {settings.contactEmail ? <p>{settings.contactEmail}</p> : null}
            </div>
          ) : null}
          {socials.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-3">
              {socials.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noreferrer" className="text-xs font-medium uppercase tracking-[0.14em] text-stone-600 underline decoration-[#d8d0c2] underline-offset-4 hover:text-[#0A0A0A]">
                  {s.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-stone-500">Shop</p>
          <ul className="mt-4 space-y-3">
            {shopLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-sm text-stone-700 transition-colors hover:text-[#0A0A0A]">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-stone-500">Help</p>
          <ul className="mt-4 space-y-3">
            {helpLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-sm text-stone-700 transition-colors hover:text-[#0A0A0A]">
                  {link.label}
                </Link>
              </li>
            ))}
            <li><Link href="/returns" className="text-sm text-stone-700 transition-colors hover:text-[#0A0A0A]">Returns</Link></li>
            <li><Link href="/privacy" className="text-sm text-stone-700 transition-colors hover:text-[#0A0A0A]">Privacy</Link></li>
            <li><Link href="/terms" className="text-sm text-stone-700 transition-colors hover:text-[#0A0A0A]">Terms</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-stone-500">Payments &amp; delivery</p>
          <ul className="mt-4 space-y-3 text-sm text-stone-700">
            <li className="flex items-start gap-2"><span className="mt-0.5 text-[#C9A24B]">*</span><span>MTN Mobile Money &amp; Airtel Money accepted</span></li>
            <li className="flex items-start gap-2"><span className="mt-0.5 text-[#C9A24B]">*</span><span>Delivery across Kampala &amp; nearby areas</span></li>
            <li className="flex items-start gap-2"><span className="mt-0.5 text-[#C9A24B]">*</span><span>Cash on delivery available by arrangement</span></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#e7e1d8] bg-[#F1EBE1]">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-md">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-stone-500">Newsletter</p>
            <p className="mt-2 text-sm leading-6 text-stone-600">Get new arrivals and offers. No spam.</p>
          </div>
          <div className="w-full max-w-md">
            <NewsletterForm />
          </div>
        </div>
      </div>
      <div className="border-t border-[#e7e1d8]">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>(c) 2026 {storeName}. All rights reserved.</p>
          <p className="tracking-wide">Prices in UGX - Made for everyday style</p>
        </div>
      </div>
    </footer>
  );
}
