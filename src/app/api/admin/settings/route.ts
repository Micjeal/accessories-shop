import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { AdminError } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { normalizeNavLinks } from "@/lib/settings";

function parseOptionalText(value: unknown, field: string, max: number): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new AdminError(`${field} must be text.`, 400);
  const v = value.trim();
  if (!v) return null;
  if (v.length > max) throw new AdminError(`${field} must be ${max} characters or less.`, 400);
  return v;
}
function parseOptionalUrl(value: unknown, field: string): string | null {
  const v = parseOptionalText(value, field, 500);
  if (!v) return null;
  try {
    const u = new URL(v);
    if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("bad");
    return v;
  } catch {
    throw new AdminError(`${field} must be a valid http(s) URL.`, 400);
  }
}

function parseOptionalImageUrl(value: unknown, field: string): string | null {
  const v = parseOptionalText(value, field, 500);
  if (!v) return null;
  if (v.startsWith("/uploads/") || v.startsWith("/icons/")) return v;
  try {
    const u = new URL(v);
    if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("bad");
    return v;
  } catch {
    throw new AdminError(`${field} must be a valid http(s) URL or a local /uploads/ path.`, 400);
  }
}
function parseOptionalInt(value: unknown, field: string, min = 0, max = 10_000_000): number | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new AdminError(`${field} must be a whole number between ${min} and ${max}.`, 400);
  }
  return value;
}
function parseOptionalDateTime(value: unknown, field: string): Date | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new AdminError(`${field} must be a date/time string.`, 400);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new AdminError(`${field} is not a valid date/time.`, 400);
  return d;
}

function parseBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  return fallback;
}

export async function PATCH(request: Request) {
  try {
    await requirePermission("settings:manage");
    const body = await readJsonObject(request);

    const storeName = typeof body.storeName === "string" ? body.storeName.trim() : "";
    if (!storeName) throw new AdminError("Store name is required.", 400);
    if (storeName.length > 100) throw new AdminError("Store name must be 100 characters or less.", 400);

    const contactEmail = parseOptionalText(body.contactEmail, "Contact email", 254);
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) throw new AdminError("Contact email is invalid.", 400);
    const contactPhone = parseOptionalText(body.contactPhone, "Contact phone", 40);
    const whatsappNumber = parseOptionalText(body.whatsappNumber, "WhatsApp number", 40);

    const deliveryFee = parseOptionalInt(body.deliveryFee, "Delivery fee") ?? 0;
    const deliveryKampalaFee = parseOptionalInt(body.deliveryKampalaFee, "Kampala delivery fee");
    const deliveryUpcountryFee = parseOptionalInt(body.deliveryUpcountryFee, "Upcountry delivery fee");
    const freeDeliveryThreshold = parseOptionalInt(body.freeDeliveryThreshold, "Free delivery threshold");

    const currency = body.currency === undefined || body.currency === null || body.currency === "" ? "UGX" : body.currency;
    if (typeof currency !== "string" || currency.trim().toUpperCase() !== "UGX") throw new AdminError("Currency must be UGX.", 400);

    const existing = await prisma.storeSettings.findUnique({ where: { id: "default" } });

    const navLinks =
      body.navLinks === undefined
        ? existing?.navLinks == null
          ? undefined
          : (existing.navLinks as Prisma.InputJsonValue)
        : normalizeNavLinks(body.navLinks);

    const data = {
      storeName,
      tagline: parseOptionalText(body.tagline, "Tagline", 160),
      logoUrl: parseOptionalImageUrl(body.logoUrl, "Logo URL"),
      faviconUrl: parseOptionalImageUrl(body.faviconUrl, "Favicon URL"),
      contactEmail,
      contactPhone,
      whatsappNumber,
      address: parseOptionalText(body.address, "Address", 300),
      openingHours: parseOptionalText(body.openingHours, "Opening hours", 200),
      currency: "UGX",
      announcement: parseOptionalText(body.announcement, "Announcement", 300),
      announcementActive: parseBool(body.announcementActive, existing?.announcementActive ?? false),
      announcementStartsAt: parseOptionalDateTime(body.announcementStartsAt, "Announcement start"),
      announcementEndsAt: parseOptionalDateTime(body.announcementEndsAt, "Announcement end"),
      deliveryFee,
      deliveryKampalaFee,
      deliveryUpcountryFee,
      freeDeliveryThreshold,
      deliveryNote: parseOptionalText(body.deliveryNote, "Delivery note", 300),
      estimatedDeliveryDays: parseOptionalText(body.estimatedDeliveryDays, "Estimated delivery days", 80),
      codEnabled: parseBool(body.codEnabled, existing?.codEnabled ?? true),
      mtnNumber: parseOptionalText(body.mtnNumber, "MTN number", 40),
      mtnName: parseOptionalText(body.mtnName, "MTN name", 100),
      airtelNumber: parseOptionalText(body.airtelNumber, "Airtel number", 40),
      airtelName: parseOptionalText(body.airtelName, "Airtel name", 100),
      bankDetails: parseOptionalText(body.bankDetails, "Bank details", 1000),
      paymentInstructions: parseOptionalText(body.paymentInstructions, "Payment instructions", 1000),
      facebookUrl: parseOptionalUrl(body.facebookUrl, "Facebook URL"),
      instagramUrl: parseOptionalUrl(body.instagramUrl, "Instagram URL"),
      tiktokUrl: parseOptionalUrl(body.tiktokUrl, "TikTok URL"),
      xUrl: parseOptionalUrl(body.xUrl, "X URL"),
      metaTitle: parseOptionalText(body.metaTitle, "Meta title", 160),
      metaDescription: parseOptionalText(body.metaDescription, "Meta description", 300),
      ogImageUrl: parseOptionalImageUrl(body.ogImageUrl, "OG image URL"),
      returnsPolicy: parseOptionalText(body.returnsPolicy, "Returns policy", 10000),
      privacyPolicy: parseOptionalText(body.privacyPolicy, "Privacy policy", 10000),
      termsPolicy: parseOptionalText(body.termsPolicy, "Terms", 10000),
      ...(navLinks === undefined ? {} : { navLinks: navLinks ?? Prisma.DbNull }),
    };

    const settings = await prisma.storeSettings.upsert({
      where: { id: "default" },
      update: data,
      create: { id: "default", ...data },
    });

    revalidateTag("store-settings", "max");
    revalidateTag("catalog", "max");
    return NextResponse.json({ settings });
  } catch (error) {
    return adminErrorResponse(error, "Update settings error");
  }
}
