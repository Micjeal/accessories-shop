"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { formatUGX } from "@/lib/format";
import { ProductImage } from "@/components/product-image";

export type AdminProductRow = {
  id: string;
  name: string;
  slug: string;
  price: number;
  imageUrl: string | null;
  isActive: boolean;
  isFeatured: boolean;
  totalStock: number;
  category: { id: string; name: string };
};

type Props = {
  products: AdminProductRow[];
  categories: { id: string; name: string }[];
  canUpdate: boolean;
};

export function ProductsTable({ products, categories, canUpdate }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [categoryId, setCategoryId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allSelected = products.length > 0 && products.every((p) => selected.has(p.id));
  const someSelected = selected.size > 0;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(products.map((p) => p.id)));
  }

  async function runBulk(action: string) {
    if (selected.size === 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: [...selected],
          action,
          ...(action === "setCategory" ? { categoryId } : {}),
        }),
      });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Bulk action failed.");
      setSelected(new Set());
      setCategoryId("");
      router.refresh();
    } catch (e: any) {
      setError(e?.message || "Bulk action failed.");
    } finally {
      setBusy(false);
    }
  }

  const stockClass = (stock: number) =>
    stock === 0 ? "text-red-600" : stock <= 3 ? "text-[#8a6722]" : "text-[#0A0A0A]";

  return (
    <div className="mt-6">
      {canUpdate ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[#e7e1d8] bg-white px-4 py-3 shadow-sm">
          <span className="text-sm text-stone-600">
            {someSelected ? `${selected.size} selected` : "Select products to bulk edit"}
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || !someSelected}
              onClick={() => void runBulk("activate")}
              className="inline-flex h-9 items-center rounded-lg border border-emerald-200 bg-white px-3 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
            >
              Activate
            </button>
            <button
              type="button"
              disabled={busy || !someSelected}
              onClick={() => void runBulk("deactivate")}
              className="inline-flex h-9 items-center rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-[#FAF7F2] disabled:opacity-50"
            >
              Deactivate
            </button>
            <button
              type="button"
              disabled={busy || !someSelected}
              onClick={() => void runBulk("feature")}
              className="inline-flex h-9 items-center rounded-lg border border-[#dccb9a] bg-white px-3 text-xs font-medium text-[#8a6722] hover:bg-[#fbf6ea] disabled:opacity-50"
            >
              Feature
            </button>
            <button
              type="button"
              disabled={busy || !someSelected}
              onClick={() => void runBulk("unfeature")}
              className="inline-flex h-9 items-center rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-[#FAF7F2] disabled:opacity-50"
            >
              Unfeature
            </button>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-xs text-[#0A0A0A] outline-none focus:border-stone-500"
              disabled={busy}
            >
              <option value="">Move to category…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy || !someSelected || !categoryId}
              onClick={() => void runBulk("setCategory")}
              className="inline-flex h-9 items-center rounded-lg bg-[#0A0A0A] px-3 text-xs font-medium text-white disabled:opacity-50"
            >
              Apply
            </button>
          </div>
        </div>
      ) : null}
      {error ? <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

      <div className="overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#e7e1d8] text-sm">
            <thead className="bg-[#FAF7F2] text-left text-xs uppercase tracking-wider text-stone-500">
              <tr>
                {canUpdate ? (
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      ref={(el) => { if (el) el.indeterminate = someSelected && !allSelected; }}
                      onChange={toggleAll}
                      className="h-4 w-4 rounded border-[#d8d0c2] accent-[#C9A24B]"
                      aria-label="Select all products"
                    />
                  </th>
                ) : null}
                <th className="px-4 py-3 font-medium">Image</th>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 text-right font-medium">Price</th>
                <th className="px-4 py-3 text-right font-medium">Total stock</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe9df]">
              {products.map((product) => (
                <tr key={product.id} className="hover:bg-[#FAF7F2]">
                  {canUpdate ? (
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(product.id)}
                        onChange={() => toggle(product.id)}
                        className="h-4 w-4 rounded border-[#d8d0c2] accent-[#C9A24B]"
                        aria-label={`Select ${product.name}`}
                      />
                    </td>
                  ) : null}
                  <td className="px-4 py-3">
                    <ProductImage
                      imageUrl={product.imageUrl}
                      name={product.name}
                      categoryName={product.category.name}
                      className="h-11 w-11 rounded-lg border border-[#e7e1d8]"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#0A0A0A]">{product.name}</p>
                    <p className="mt-0.5 font-mono text-xs text-stone-500">{product.slug}</p>
                  </td>
                  <td className="px-4 py-3 text-stone-600">{product.category.name}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-[#0A0A0A]">
                    {formatUGX(product.price)}
                  </td>
                  <td className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${stockClass(product.totalStock)}`}>
                    {product.totalStock}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        product.isActive ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-700"
                      }`}
                    >
                      {product.isActive ? "Active" : "Inactive"}
                    </span>
                    {product.isFeatured ? (
                      <span className="ml-1.5 inline-flex rounded-full bg-[#f3ede3] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#8a6722]">
                        Featured
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    {canUpdate ? (
                      <Link
                        href={`/admin/products/${product.id}/edit`}
                        className="text-xs font-semibold text-[#8a6722] hover:underline"
                      >
                        Edit
                      </Link>
                    ) : (
                      <span className="text-xs text-stone-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
