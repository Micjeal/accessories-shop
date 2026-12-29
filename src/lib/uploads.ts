import crypto from "crypto";
import path from "path";
import { mkdir, unlink, writeFile } from "fs/promises";

const ALLOWED = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function validateImageFile(file: File): { ext: string } | { error: string } {
  const ext = ALLOWED.get(file.type);
  if (!ext) return { error: "Only JPG, PNG, and WEBP images are allowed." };
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) return { error: "Image must be 5MB or smaller." };
  return { ext };
}

function cloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (cloudName && apiKey && apiSecret) return { cloudName, apiKey, apiSecret };
  if (cloudName || apiKey || apiSecret) {
    throw new Error("Cloudinary is partially configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET together.");
  }
  return null;
}

export function isCloudinaryConfigured() {
  return cloudinaryConfig() !== null;
}

export async function storeUploadedImage(file: File, bytes: Buffer): Promise<{ url: string; publicId: string | null }> {
  const valid = validateImageFile(file);
  if ("error" in valid) throw new Error(valid.error);
  if (bytes.length > MAX_UPLOAD_BYTES) throw new Error("Image must be 5MB or smaller.");

  const cfg = cloudinaryConfig();
  if (cfg) {
    return uploadToCloudinary(cfg, file, bytes, valid.ext);
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("Image storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in production.");
  }

  const name = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${valid.ext}`;
  const dir = path.join(process.cwd(), "public", "uploads", "products");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes);
  return { url: `/uploads/products/${name}`, publicId: null };
}

async function uploadToCloudinary(
  cfg: { cloudName: string; apiKey: string; apiSecret: string },
  file: File,
  bytes: Buffer,
  ext: string,
): Promise<{ url: string; publicId: string }> {
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "accessories-shop/products";
  const publicId = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}`;
  // Signature per Cloudinary docs: sign sorted params string (excluding file/api_key/resource_type) + api_secret
  const toSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${cfg.apiSecret}`;
  const signature = crypto.createHash("sha1").update(toSign).digest("hex");

  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(bytes)], { type: file.type }), `upload.${ext}`);
  form.append("api_key", cfg.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("signature", signature);
  form.append("folder", folder);
  form.append("public_id", publicId);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`, {
    method: "POST",
    body: form,
  });
  const data: any = await res.json().catch(() => null);
  if (!res.ok || typeof data?.secure_url !== "string") {
    const msg = typeof data?.error?.message === "string" ? data.error.message : "Cloudinary upload failed.";
    throw new Error(msg);
  }
  return { url: data.secure_url as string, publicId: (data.public_id as string) || `${folder}/${publicId}` };
}

export async function deleteStoredImage(opts: { url: string; publicId?: string | null }) {
  const cfg = cloudinaryConfig();
  if (opts.publicId && cfg) {
    await deleteCloudinaryAsset(cfg, opts.publicId);
    return;
  }
  // Local dev fallback file cleanup (best-effort). Only for local upload paths.
  if (opts.url.startsWith("/uploads/products/")) {
    const safeName = path.basename(opts.url);
    const filePath = path.join(process.cwd(), "public", "uploads", "products", safeName);
    try { await unlink(filePath); } catch { /* ignore missing local file */ }
  }
}

async function deleteCloudinaryAsset(cfg: { cloudName: string; apiKey: string; apiSecret: string }, publicId: string) {
  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `public_id=${publicId}&timestamp=${timestamp}${cfg.apiSecret}`;
  const signature = crypto.createHash("sha1").update(toSign).digest("hex");
  const form = new FormData();
  form.append("public_id", publicId);
  form.append("api_key", cfg.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("signature", signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/destroy`, {
    method: "POST",
    body: form,
  });
  const data: any = await res.json().catch(() => null);
  if (!res.ok || (data?.result !== "ok" && data?.result !== "not found")) {
    const msg = typeof data?.error?.message === "string" ? data.error.message : `Cloudinary delete failed (${data?.result ?? res.status}).`;
    throw new Error(msg);
  }
}
