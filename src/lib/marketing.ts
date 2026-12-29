export const BANNER_POSITIONS = ["HERO", "PROMO"] as const;
export type BannerPositionValue = (typeof BANNER_POSITIONS)[number];

export function isBannerPosition(value: unknown): value is BannerPositionValue {
  return typeof value === "string" && (BANNER_POSITIONS as readonly string[]).includes(value);
}

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (!email || email.length > 254) return null;
  // Simple practical validation
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function sanitizeInternalLink(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw !== "string") return null;
  const v = raw.trim();
  if (!v) return null;
  // Allow only internal absolute paths like /search or /category/bags
  if (!v.startsWith("/") || v.startsWith("//")) return null;
  // Reject protocol-looking or dangerous values
  if (v.includes("\\") || /[\u0000-\u001f]/.test(v)) return null;
  const lower = v.toLowerCase();
  if (lower.startsWith("/javascript:") || lower.includes("javascript:")) return null;
  return v;
}

export function isBannerActiveNow(banner: { isActive: boolean; startsAt: Date | null; endsAt: Date | null }, now = new Date()) {
  if (!banner.isActive) return false;
  if (banner.startsAt && now < banner.startsAt) return false;
  if (banner.endsAt && now > banner.endsAt) return false;
  return true;
}
