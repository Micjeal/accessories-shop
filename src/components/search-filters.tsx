"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

type Category = { id: string; name: string; slug: string; _count: { products: number } };

function CategoryIcon({ name }: { name: string }) {
  const n = name.toLowerCase();
  const common = "h-4 w-4 text-[#8B7332]";
  if (n.includes("watch")) return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="6"/><path d="M12 9v3l2 2M9 3h6l-1 3H10L9 3Zm0 18h6l-1-3h-4l-1 3Z"/></svg>;
  if (n.includes("bag")) return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 8V6a6 6 0 1 1 12 0v2"/><path d="M3 8h18l-1 13H4L3 8Z"/></svg>;
  if (n.includes("audio") || n.includes("ear")) return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 13a8 8 0 0 1 16 0"/><rect x="3" y="13" width="4" height="7" rx="1.5"/><rect x="17" y="13" width="4" height="7" rx="1.5"/></svg>;
  if (n.includes("sunglass") || n.includes("glass")) return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="7" cy="12" r="3"/><circle cx="17" cy="12" r="3"/><path d="M10 12h4M2 12h2m16 0h2"/></svg>;
  if (n.includes("jewel") || n.includes("ring")) return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m12 3 3 4-3 14L9 7l3-4Z"/><path d="M5 7h14"/></svg>;
  if (n.includes("phone") || n.includes("charger") || n.includes("tech")) return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M10 17h4"/></svg>;
  return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m12 3 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.8l6.5-.9L12 3Z"/></svg>;
}

export function SearchFilters({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [pending, startTransition] = useTransition();

  const query = sp.get("q") ?? "";
  const sort = sp.get("sort") ?? "";
  const minPrice = sp.get("minPrice") ?? "";
  const maxPrice = sp.get("maxPrice") ?? "";
  const inStockOnly = sp.get("inStock") === "1";
  const selectedCategories = sp.getAll("category");
  const activeFilterCount = selectedCategories.length + (inStockOnly ? 1 : 0) + (minPrice ? 1 : 0) + (maxPrice ? 1 : 0);

  function navigate(next: URLSearchParams) {
    const qs = next.toString();
    startTransition(() => {
      router.replace(qs ? `/search?${qs}` : "/search", { scroll: false });
    });
  }

  function toggleCategory(slug: string) {
    const next = new URLSearchParams(sp.toString());
    const current = new Set(next.getAll("category"));
    if (current.has(slug)) current.delete(slug); else current.add(slug);
    next.delete("category");
    [...current].forEach((c) => next.append("category", c));
    navigate(next);
  }

  function toggleInStock() {
    const next = new URLSearchParams(sp.toString());
    if (next.get("inStock") === "1") next.delete("inStock"); else next.set("inStock", "1");
    navigate(next);
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const next = new URLSearchParams(sp.toString());
    const min = String(fd.get("minPrice") || "").trim();
    const max = String(fd.get("maxPrice") || "").trim();
    if (min) next.set("minPrice", min); else next.delete("minPrice");
    if (max) next.set("maxPrice", max); else next.delete("maxPrice");
    // preserve q/sort/category/inStock already in next
    if (query) next.set("q", query); else next.delete("q");
    if (sort) next.set("sort", sort); else next.delete("sort");
    navigate(next);
  }

  function clearAll() {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    startTransition(() => { router.replace(next.toString() ? `/search?${next}` : "/search", { scroll: false }); });
  }

  return (
    <aside className="rounded-[20px] border border-[#E8E2D5] bg-white p-5 shadow-sm lg:h-full lg:overflow-hidden">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">Filters</p>
          <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-2xl font-medium text-[#0D0C0A]">Refine results</h2>
        </div>
        <div className="flex items-center gap-2">
          {pending ? <span className="text-[11px] text-stone-500">Updating...</span> : null}
          {activeFilterCount > 0 ? <span className="rounded-full bg-[#F3EFE3] px-2.5 py-1 text-[11px] font-semibold text-[#8B7332]">{activeFilterCount}</span> : null}
        </div>
      </div>

      <form onSubmit={onSubmit} className="mt-4 flex h-[calc(100%-4rem)] flex-col">
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1 max-h-[240px] lg:max-h-none">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Category</p>
            <div className="mt-3 space-y-2">
              {categories.map((category) => {
                const checked = selectedCategories.includes(category.slug);
                return (
                  <label key={category.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-2 text-sm text-stone-700 transition hover:bg-[#FAF7F0]">
                    <span className="flex min-w-0 items-center gap-3">
                      <input type="checkbox" checked={checked} onChange={() => toggleCategory(category.slug)} className="h-4 w-4 rounded border-[#D9D1C2] text-[#0D0C0A] focus:ring-[#8B7332]/30" />
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F3EFE3]"><CategoryIcon name={category.name} /></span>
                      <span className="truncate">{category.name}</span>
                    </span>
                    <span className={`text-xs ${checked ? "text-[#8B7332]" : "text-stone-500"}`}>{category._count.products}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#EFEAE1] pt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Price (UGX)</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-[11px] text-stone-500">Min</span>
                <input name="minPrice" type="number" min="0" inputMode="numeric" defaultValue={minPrice} key={`min-${minPrice}`} placeholder="0" className="h-10 w-full rounded-xl border border-[#D9D1C2] bg-white px-3 text-sm text-stone-800 outline-none focus:border-[#8B7332]" />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] text-stone-500">Max</span>
                <input name="maxPrice" type="number" min="0" inputMode="numeric" defaultValue={maxPrice} key={`max-${maxPrice}`} placeholder="500000" className="h-10 w-full rounded-xl border border-[#D9D1C2] bg-white px-3 text-sm text-stone-800 outline-none focus:border-[#8B7332]" />
              </label>
            </div>
          </div>

          <div className="border-t border-[#EFEAE1] pt-4">
            <label className="flex cursor-pointer items-center gap-3 text-sm text-stone-700">
              <input type="checkbox" checked={inStockOnly} onChange={toggleInStock} className="h-4 w-4 rounded border-[#D9D1C2] text-[#0D0C0A] focus:ring-[#8B7332]/30" />
              In stock only
            </label>
          </div>
        </div>

        <div className="mt-4 flex gap-2 border-t border-[#EFEAE1] pt-4">
          <button type="submit" className="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-[#0D0C0A] px-4 text-sm font-medium text-white hover:bg-[#2a2520]">Apply price</button>
          <button type="button" onClick={clearAll} className="inline-flex h-10 items-center justify-center rounded-full border border-[#D9D1C2] px-4 text-sm font-medium text-stone-700 hover:border-[#8B7332]/40">Clear</button>
        </div>
      </form>
    </aside>
  );
}
