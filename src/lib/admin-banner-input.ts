import { AdminError } from "@/lib/admin";
import { isBannerPosition, sanitizeInternalLink } from "@/lib/marketing";

function parseText(value: unknown, field: string, max: number, required = false): string | null {
  if (value === undefined || value === null || value === "") {
    if (required) throw new AdminError(`${field} is required.`, 400);
    return null;
  }
  if (typeof value !== "string") throw new AdminError(`${field} must be text.`, 400);
  const v = value.trim();
  if (!v) {
    if (required) throw new AdminError(`${field} is required.`, 400);
    return null;
  }
  if (v.length > max) throw new AdminError(`${field} must be ${max} characters or less.`, 400);
  return v;
}

function parseDate(value: unknown, field: string): Date | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new AdminError(`${field} must be a date/time.`, 400);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new AdminError(`${field} is invalid.`, 400);
  return d;
}

export function parseBannerInput(body: Record<string, unknown>) {
  const title = parseText(body.title, "Title", 120, true)!;
  const subtitle = parseText(body.subtitle, "Subtitle", 200, false);
  const imageUrl = parseText(body.imageUrl, "Image URL", 500, false);
  const rawLink = body.linkUrl;
  let linkUrl: string | null = null;
  if (rawLink !== undefined && rawLink !== null && rawLink !== "") {
    if (typeof rawLink !== "string") throw new AdminError("Link URL must be text.", 400);
    linkUrl = sanitizeInternalLink(rawLink);
    if (!linkUrl) throw new AdminError("Link URL must be an internal path starting with /.", 400);
  }
  if (!isBannerPosition(body.position)) throw new AdminError("Position must be HERO or PROMO.", 400);
  const position = body.position;
  const isActive = typeof body.isActive === "boolean" ? body.isActive : true;
  const sortOrder = typeof body.sortOrder === "number" && Number.isInteger(body.sortOrder) ? body.sortOrder : 0;
  const startsAt = parseDate(body.startsAt, "Start date");
  const endsAt = parseDate(body.endsAt, "End date");
  if (startsAt && endsAt && endsAt <= startsAt) throw new AdminError("End date must be after start date.", 400);
  return { title, subtitle, imageUrl, linkUrl, position, isActive, sortOrder, startsAt, endsAt };
}
