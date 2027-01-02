"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ProductImage } from "@/components/product-image";

export type ProductFormCategory = {
  id: string;
  name: string;
};

export type ProductFormVariantValue = {
  id?: string;
  color: string;
  size: string;
  price: string;
  stock: string;
  lowStockThreshold: string;
  sku: string;
  isActive: boolean;
};

export type ProductFormAttributeRow = {
  key: string;
  value: string;
};

export type ProductFormInitial = {
  name: string;
  slug: string;
  categoryId: string;
  description: string;
  price: string;
  compareAtPrice: string;
  imageUrl: string;
  attributes: ProductFormAttributeRow[];
  isActive: boolean;
  isFeatured: boolean;
  variants: ProductFormVariantValue[];
};

type ProductFormProps = {
  mode: "create" | "edit";
  productId?: string;
  categories: ProductFormCategory[];
  initial: ProductFormInitial;
  canDelete?: boolean;
};

const inputClass =
  "w-full rounded-lg border border-[#d8d0c2] bg-white px-3 py-2 text-sm text-[#0A0A0A] shadow-sm outline-none transition placeholder:text-stone-400 focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500";

const labelClass = "block text-xs font-medium uppercase tracking-wider text-stone-500";

function toNumberOrNull(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  return Number(trimmed);
}

export function ProductForm({
  mode,
  productId,
  categories,
  initial,
  canDelete = false,
}: ProductFormProps) {
  const router = useRouter();

  const [name, setName] = useState(initial.name);
  const [slug, setSlug] = useState(initial.slug);
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [description, setDescription] = useState(initial.description);
  const [price, setPrice] = useState(initial.price);
  const [compareAtPrice, setCompareAtPrice] = useState(initial.compareAtPrice);
  const [imageUrl, setImageUrl] = useState(initial.imageUrl);
  const [uploadingImage, setUploadingImage] = useState(false);
  async function uploadImageInline(file: File) {
    setUploadingImage(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/uploads", { method: "POST", body: fd });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Image upload failed.");
      if (typeof data?.url === "string") setImageUrl(data.url);
    } catch (e: any) {
      setError(e?.message || "Image upload failed.");
    } finally {
      setUploadingImage(false);
    }
  }
  const [attributes, setAttributes] = useState<ProductFormAttributeRow[]>(initial.attributes);
  const [isActive, setIsActive] = useState(initial.isActive);
  const [isFeatured, setIsFeatured] = useState(initial.isFeatured);
  const [variants, setVariants] = useState<ProductFormVariantValue[]>(initial.variants);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const busy = submitting || deleting;

  function updateVariant(index: number, patch: Partial<ProductFormVariantValue>) {
    setVariants((current) =>
      current.map((variant, i) => (i === index ? { ...variant, ...patch } : variant)),
    );
  }

  function addVariant() {
    setVariants((current) => [
      ...current,
      {
        color: "",
        size: "",
        price: price.trim(),
        stock: "0",
        lowStockThreshold: "",
        sku: "",
        isActive: true,
      },
    ]);
  }

  function removeVariant(index: number) {
    setVariants((current) => current.filter((_, i) => i !== index));
  }

  function updateAttribute(index: number, patch: Partial<ProductFormAttributeRow>) {
    setAttributes((current) =>
      current.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (variants.length === 0) {
      setError("At least one variant is required.");
      return;
    }

    setSubmitting(true);

    const attributesPayload: Record<string, string> = {};
    for (const row of attributes) {
      const key = row.key.trim();
      const value = row.value.trim();
      if (!key && !value) continue;
      attributesPayload[key] = value;
    }

    const payload = {
      name: name.trim(),
      slug: slug.trim(),
      categoryId,
      description: description.trim(),
      price: toNumberOrNull(price),
      compareAtPrice: toNumberOrNull(compareAtPrice),
      imageUrl: imageUrl.trim() === "" ? null : imageUrl.trim(),
      attributes: Object.keys(attributesPayload).length > 0 ? attributesPayload : null,
      isActive,
      isFeatured,
      variants: variants.map((variant) => ({
        ...(variant.id ? { id: variant.id } : {}),
        color: variant.color.trim(),
        size: variant.size.trim(),
        price: toNumberOrNull(variant.price),
        stock: toNumberOrNull(variant.stock),
        lowStockThreshold: toNumberOrNull(variant.lowStockThreshold),
        sku: variant.sku.trim(),
        isActive: variant.isActive,
      })),
    };

    try {
      const url =
        mode === "create" ? "/api/admin/products" : `/api/admin/products/${productId}`;
      const res = await fetch(url, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          typeof data?.error === "string" ? data.error : "Could not save the product.",
        );
        setSubmitting(false);
        return;
      }
      router.push("/admin/products");
      router.refresh();
    } catch {
      setError("Could not save the product. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!productId) return;
    const confirmed = window.confirm(
      `Delete "${name.trim() || "this product"}"?\n\nIf this product has order history, it will be deactivated (soft-deleted) and hidden from the shop so past orders keep their details. If it has no order history, it will be permanently deleted along with its variants.`,
    );
    if (!confirmed) return;

    setError(null);
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/products/${productId}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          typeof data?.error === "string" ? data.error : "Could not delete the product.",
        );
        setDeleting(false);
        return;
      }
      router.push(`/admin/products?deleted=${data?.mode === "soft" ? "soft" : "hard"}`);
      router.refresh();
    } catch {
      setError("Could not delete the product. Check your connection and try again.");
      setDeleting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-[#0A0A0A]">
          Basic information
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="product-name">
              Name
            </label>
            <input
              id="product-name"
              name="name"
              className={`${inputClass} mt-1.5`}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Classic Leather Watch"
              required
              disabled={busy}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="product-slug">
              Slug
            </label>
            <input
              id="product-slug"
              name="slug"
              className={`${inputClass} mt-1.5`}
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              placeholder="Auto-generated from name if left blank"
              disabled={busy}
            />
            <p className="mt-1 text-xs text-stone-500">
              Used in the shop URL. Leave blank on create to generate a unique slug from
              the name.
            </p>
          </div>

          <div>
            <label className={labelClass} htmlFor="product-category">
              Category
            </label>
            <select
              id="product-category"
              name="categoryId"
              className={`${inputClass} mt-1.5`}
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              disabled={busy}
            >
              <option value="">Select a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="product-description">
              Description
            </label>
            <textarea
              id="product-description"
              name="description"
              rows={4}
              className={`${inputClass} mt-1.5`}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe the product for customers"
              required
              disabled={busy}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="product-price">
              Base price (UGX)
            </label>
            <input
              id="product-price"
              name="price"
              type="number"
              min={0}
              step={1}
              className={`${inputClass} mt-1.5`}
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="85000"
              required
              disabled={busy}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="product-compare-price">
              Compare-at price (UGX, optional)
            </label>
            <input
              id="product-compare-price"
              name="compareAtPrice"
              type="number"
              min={0}
              step={1}
              className={`${inputClass} mt-1.5`}
              value={compareAtPrice}
              onChange={(event) => setCompareAtPrice(event.target.value)}
              placeholder="Optional"
              disabled={busy}
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="product-image">
              Product image (optional)
            </label>
            <div className="mt-1.5 flex items-start gap-3">
              <ProductImage
                imageUrl={imageUrl.trim() === "" ? null : imageUrl.trim()}
                name={name.trim() === "" ? "Product" : name}
                categoryName={categories.find((c) => c.id === categoryId)?.name}
                className="h-16 w-16 shrink-0 rounded-xl border border-[#e7e1d8]"
              />
              <div className="min-w-0 flex-1">
                <div
                  onDragOver={(e) => { e.preventDefault(); }}
                  onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) void uploadImageInline(f); }}
                  className="rounded-xl border-2 border-dashed border-[#ddd5c9] bg-[#FAF7F2] p-3"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <label className={`inline-flex h-9 cursor-pointer items-center rounded-full border border-[#d8d0c2] bg-white px-4 text-xs font-medium text-stone-700 hover:border-[#b9ad98] ${busy || uploadingImage ? "opacity-60" : ""}`}>
                      {uploadingImage ? "Uploading..." : "Upload image"}
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={busy || uploadingImage}
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadImageInline(f); e.currentTarget.value = ""; }} />
                    </label>
                    <span className="text-xs text-stone-500">Drag & drop an image here, or paste a URL below.</span>
                  </div>
                  <input
                    id="product-image"
                    name="imageUrl"
                    className={`${inputClass} mt-3`}
                    value={imageUrl}
                    onChange={(event) => setImageUrl(event.target.value)}
                    placeholder="Paste image URL (or upload above)"
                    disabled={busy}
                  />
                </div>
                <p className="mt-1.5 text-xs leading-5 text-stone-500">
                  JPG/PNG/WEBP, max 5MB. Uploaded image fills the URL automatically.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 sm:col-span-2">
            <label className="inline-flex items-center gap-2 text-sm text-stone-700">
              <input
                type="checkbox"
                name="isActive"
                className="h-4 w-4 rounded border-[#d8d0c2] accent-[#C9A24B]"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
                disabled={busy}
              />
              Active (visible in the shop)
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-stone-700">
              <input
                type="checkbox"
                name="isFeatured"
                className="h-4 w-4 rounded border-[#d8d0c2] accent-[#C9A24B]"
                checked={isFeatured}
                onChange={(event) => setIsFeatured(event.target.checked)}
                disabled={busy}
              />
              Featured
            </label>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#0A0A0A]">
              Attributes
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Optional details shown on the product page (e.g. material, movement).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAttributes((current) => [...current, { key: "", value: "" }])}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-[#d8d0c2] bg-white px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-[#FAF7F2] disabled:opacity-60"
            disabled={busy}
          >
            + Add attribute
          </button>
        </div>

        {attributes.length === 0 ? (
          <p className="mt-4 text-sm text-stone-500">No attributes yet.</p>
        ) : (
          <div className="mt-4 space-y-2">
            {attributes.map((row, index) => (
              <div key={index} className="flex flex-col gap-2 sm:flex-row">
                <input
                  aria-label={`Attribute ${index + 1} name`}
                  className={inputClass}
                  value={row.key}
                  onChange={(event) => updateAttribute(index, { key: event.target.value })}
                  placeholder="Name (e.g. Material)"
                  disabled={busy}
                />
                <input
                  aria-label={`Attribute ${index + 1} value`}
                  className={inputClass}
                  value={row.value}
                  onChange={(event) => updateAttribute(index, { value: event.target.value })}
                  placeholder="Value (e.g. Genuine leather)"
                  disabled={busy}
                />
                <button
                  type="button"
                  onClick={() =>
                    setAttributes((current) => current.filter((_, i) => i !== index))
                  }
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-[#d8d0c2] bg-white px-3 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60"
                  disabled={busy}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#0A0A0A]">
              Variants
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              At least one variant is required. Each color and size combination must be
              unique. SKUs are generated automatically when left blank.
            </p>
          </div>
          <button
            type="button"
            onClick={addVariant}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-[#d8d0c2] bg-white px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-[#FAF7F2] disabled:opacity-60"
            disabled={busy}
          >
            + Add variant
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {variants.map((variant, index) => (
            <div
              key={variant.id ?? `new-${index}`}
              className="rounded-xl border border-[#e7e1d8] bg-[#FAF7F2]/60 p-4"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Variant {index + 1}
                  {variant.id ? "" : " (new)"}
                </p>
                <button
                  type="button"
                  onClick={() => removeVariant(index)}
                  className="text-xs font-medium text-red-600 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={busy || variants.length <= 1}
                  title={
                    variants.length <= 1
                      ? "A product needs at least one variant"
                      : "Remove this variant"
                  }
                >
                  Remove variant
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                <div>
                  <label className={labelClass} htmlFor={`variant-color-${index}`}>
                    Color
                  </label>
                  <input
                    id={`variant-color-${index}`}
                    className={`${inputClass} mt-1.5`}
                    value={variant.color}
                    onChange={(event) =>
                      updateVariant(index, { color: event.target.value })
                    }
                    placeholder="e.g. Brown"
                    disabled={busy}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`variant-size-${index}`}>
                    Size
                  </label>
                  <input
                    id={`variant-size-${index}`}
                    className={`${inputClass} mt-1.5`}
                    value={variant.size}
                    onChange={(event) => updateVariant(index, { size: event.target.value })}
                    placeholder="e.g. 42mm"
                    disabled={busy}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`variant-price-${index}`}>
                    Price (UGX)
                  </label>
                  <input
                    id={`variant-price-${index}`}
                    type="number"
                    min={0}
                    step={1}
                    className={`${inputClass} mt-1.5`}
                    value={variant.price}
                    onChange={(event) =>
                      updateVariant(index, { price: event.target.value })
                    }
                    placeholder="85000"
                    disabled={busy}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`variant-stock-${index}`}>
                    Stock
                  </label>
                  <input
                    id={`variant-stock-${index}`}
                    type="number"
                    min={0}
                    step={1}
                    className={`${inputClass} mt-1.5`}
                    value={variant.stock}
                    onChange={(event) =>
                      updateVariant(index, { stock: event.target.value })
                    }
                    placeholder="0"
                    disabled={busy}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`variant-lowstock-${index}`}>
                    Low-stock alert
                  </label>
                  <input
                    id={`variant-lowstock-${index}`}
                    type="number"
                    min={0}
                    step={1}
                    className={`${inputClass} mt-1.5`}
                    value={variant.lowStockThreshold}
                    onChange={(event) =>
                      updateVariant(index, { lowStockThreshold: event.target.value })
                    }
                    placeholder="Default (5)"
                    disabled={busy}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`variant-sku-${index}`}>
                    SKU
                  </label>
                  <input
                    id={`variant-sku-${index}`}
                    className={`${inputClass} mt-1.5`}
                    value={variant.sku}
                    onChange={(event) => updateVariant(index, { sku: event.target.value })}
                    placeholder="Auto if blank"
                    disabled={busy}
                  />
                </div>
              </div>

              <label className="mt-3 inline-flex items-center gap-2 text-sm text-stone-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-[#d8d0c2] accent-[#C9A24B]"
                  checked={variant.isActive}
                  onChange={(event) =>
                    updateVariant(index, { isActive: event.target.checked })
                  }
                  disabled={busy}
                />
                Variant active
              </label>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-11 items-center justify-center rounded-lg bg-[#0A0A0A] px-5 text-sm font-medium text-white transition-colors hover:bg-[#2a2520] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting
            ? "Saving…"
            : mode === "create"
              ? "Create product"
              : "Save changes"}
        </button>
        <Link
          href="/admin/products"
          className="inline-flex h-11 items-center justify-center rounded-lg border border-[#d8d0c2] bg-white px-5 text-sm font-medium text-stone-700 transition-colors hover:bg-[#FAF7F2]"
        >
          Cancel
        </Link>
        {mode === "edit" && canDelete && productId ? (
          <button
            type="button"
            onClick={handleDelete}
            disabled={busy}
            className="ml-auto inline-flex h-11 items-center justify-center rounded-lg border border-red-300 bg-white px-5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {deleting ? "Deleting…" : "Delete product"}
          </button>
        ) : null}
      </div>
    </form>
  );
}
