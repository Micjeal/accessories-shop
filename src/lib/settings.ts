import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/db";

export type StoreSettingsData = {
  id: string;
  storeName: string;
  tagline: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  whatsappNumber: string | null;
  address: string | null;
  openingHours: string | null;
  currency: string;
  announcement: string | null;
  announcementActive: boolean;
  announcementStartsAt: Date | null;
  announcementEndsAt: Date | null;
  navLinks: { label: string; href: string }[] | null;
  deliveryFee: number;
  deliveryKampalaFee: number | null;
  deliveryUpcountryFee: number | null;
  freeDeliveryThreshold: number | null;
  deliveryNote: string | null;
  estimatedDeliveryDays: string | null;
  codEnabled: boolean;
  mtnNumber: string | null;
  mtnName: string | null;
  airtelNumber: string | null;
  airtelName: string | null;
  bankDetails: string | null;
  paymentInstructions: string | null;
  facebookUrl: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  xUrl: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  ogImageUrl: string | null;
  returnsPolicy: string | null;
  privacyPolicy: string | null;
  termsPolicy: string | null;
};

const DEFAULTS: StoreSettingsData = {
  id: "default",
  storeName: "Accessories Shop",
  tagline: "Everyday accessories for Kampala life",
  logoUrl: null,
  faviconUrl: null,
  contactEmail: null,
  contactPhone: null,
  whatsappNumber: null,
  address: null,
  openingHours: null,
  currency: "UGX",
  announcement: null,
  announcementActive: false,
  announcementStartsAt: null,
  announcementEndsAt: null,
  navLinks: null,
  deliveryFee: 0,
  deliveryKampalaFee: null,
  deliveryUpcountryFee: null,
  freeDeliveryThreshold: null,
  deliveryNote: null,
  estimatedDeliveryDays: null,
  codEnabled: true,
  mtnNumber: null,
  mtnName: null,
  airtelNumber: null,
  airtelName: null,
  bankDetails: null,
  paymentInstructions: null,
  facebookUrl: null,
  instagramUrl: null,
  tiktokUrl: null,
  xUrl: null,
  metaTitle: null,
  metaDescription: null,
  ogImageUrl: null,
  returnsPolicy: null,
  privacyPolicy: null,
  termsPolicy: null,
};

export type NavLink = { label: string; href: string };

export function normalizeNavLinks(value: unknown): NavLink[] | null {
  if (!Array.isArray(value)) return null;
  const links: NavLink[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const label = typeof (entry as any).label === "string" ? (entry as any).label.trim() : "";
    const href = typeof (entry as any).href === "string" ? (entry as any).href.trim() : "";
    if (!label || !href || label.length > 60 || href.length > 300) continue;
    const isInternal = href.startsWith("/") && !href.startsWith("//");
    const isExternal = /^https?:\/\//i.test(href);
    if (!isInternal && !isExternal) continue;
    links.push({ label, href });
    if (links.length >= 10) break;
  }
  return links.length > 0 ? links : null;
}

/** Announcement is live only when enabled, has text, and is inside its optional schedule window. */
export function getLiveAnnouncement(settings: Pick<StoreSettingsData, "announcement" | "announcementActive" | "announcementStartsAt" | "announcementEndsAt">, now = new Date()): string | null {
  if (!settings.announcementActive || !settings.announcement?.trim()) return null;
  if (settings.announcementStartsAt && now < settings.announcementStartsAt) return null;
  if (settings.announcementEndsAt && now > settings.announcementEndsAt) return null;
  return settings.announcement;
}

export type DeliveryZone = "KAMPALA" | "UPCOUNTRY";

export function computeDeliveryFee(settings: Pick<StoreSettingsData, "deliveryFee" | "deliveryKampalaFee" | "deliveryUpcountryFee" | "freeDeliveryThreshold">, subtotalAfterDiscount: number, zone?: string | null): { deliveryFee: number; deliveryZone: DeliveryZone | null } {
  const normalizedZone: DeliveryZone | null = zone === "KAMPALA" || zone === "UPCOUNTRY" ? zone : null;
  let fee = Number.isInteger(settings.deliveryFee) && settings.deliveryFee > 0 ? settings.deliveryFee : 0;
  if (normalizedZone === "KAMPALA" && Number.isInteger(settings.deliveryKampalaFee) && (settings.deliveryKampalaFee as number) >= 0) {
    fee = settings.deliveryKampalaFee as number;
  } else if (normalizedZone === "UPCOUNTRY" && Number.isInteger(settings.deliveryUpcountryFee) && (settings.deliveryUpcountryFee as number) >= 0) {
    fee = settings.deliveryUpcountryFee as number;
  }
  if (Number.isInteger(settings.freeDeliveryThreshold) && (settings.freeDeliveryThreshold as number) >= 0 && subtotalAfterDiscount >= (settings.freeDeliveryThreshold as number)) {
    fee = 0;
  }
  return { deliveryFee: Math.max(0, Math.floor(fee)), deliveryZone: normalizedZone };
}

export async function getStoreSettings(): Promise<StoreSettingsData> {
  "use cache";
  cacheTag("store-settings");
  cacheLife("minutes");
  try {
    const row = await prisma.storeSettings.findUnique({ where: { id: "default" } });
    if (!row) return DEFAULTS;
    return { ...DEFAULTS, ...row,
      navLinks: normalizeNavLinks(row.navLinks),
      storeName: row.storeName || DEFAULTS.storeName,
      deliveryFee: Number.isInteger(row.deliveryFee) && row.deliveryFee >= 0 ? row.deliveryFee : 0,
      currency: row.currency || "UGX",
    };
  } catch {
    return DEFAULTS;
  }
}
