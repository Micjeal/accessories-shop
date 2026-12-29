const ugxFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

/** Formats an integer UGX amount, e.g. 45000 -> "UGX 45,000". */
export function formatUGX(amount: number): string {
  return `UGX ${ugxFormatter.format(Math.round(amount))}`;
}

export function placeholderImageUrl(name: string, size = "600x600"): string {
  return `https://placehold.co/${size}?text=${encodeURIComponent(name)}`;
}

/**
 * True when a URL is a grey placehold.co placeholder (including the
 * placeholder generated for missing images). Such URLs are rendered as a
 * designed fallback instead of a stretched grey box.
 */
export function isPlaceholderImageUrl(
  imageUrl: string | null | undefined,
): boolean {
  if (!imageUrl || imageUrl.trim().length === 0) return true;
  try {
    const host = new URL(imageUrl.trim()).hostname.toLowerCase();
    return host === "placehold.co" || host.endsWith(".placehold.co");
  } catch {
    return false;
  }
}

export function getProductImageUrl(
  imageUrl: string | null | undefined,
  name: string,
): string {
  return imageUrl && imageUrl.trim().length > 0 ? imageUrl : placeholderImageUrl(name);
}

/** Up to two serif-initial letters for a product name, e.g. "Classic Leather Watch" -> "CL". */
export function productInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
