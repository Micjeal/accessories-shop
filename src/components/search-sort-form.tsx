"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

export function SearchSortForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const [pending, startTransition] = useTransition();
  const sort = sp.get("sort") ?? "";

  function onChange(value: string) {
    const next = new URLSearchParams(sp.toString());
    if (value) next.set("sort", value); else next.delete("sort");
    startTransition(() => router.replace(`/search?${next.toString()}`, { scroll: false }));
  }

  return (
    <div className="flex items-center gap-3">
      <label htmlFor="search-sort" className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Sort</label>
      <select
        id="search-sort"
        value={sort}
        onChange={(e) => onChange(e.target.value)}
        disabled={pending}
        className="h-10 rounded-full border border-[#D9D1C2] bg-white px-4 text-sm text-stone-800 outline-none focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/10 disabled:opacity-60"
      >
        <option value="">Featured</option>
        <option value="price-asc">Price: low to high</option>
        <option value="price-desc">Price: high to low</option>
        <option value="name">Name</option>
      </select>
    </div>
  );
}
