"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

type SearchFormProps = {
  id?: string;
  defaultValue?: string;
  size?: "sm" | "lg";
  className?: string;
  placeholder?: string;
  showButton?: boolean;
  hiddenFields?: Record<string, string | string[] | undefined>;
};

const sizeClasses = {
  sm: {
    form: "w-full",
    icon: "left-3.5 h-4 w-4",
    input:
      "h-10 rounded-full border-[#E8E2D5] bg-white/90 pl-10 pr-4 text-sm focus:bg-white",
    button: "h-10 px-4 text-sm",
  },
  lg: {
    form: "w-full",
    icon: "left-4 h-5 w-5",
    input:
      "h-12 rounded-full border-[#E8E2D5] bg-white pl-11 pr-28 text-base shadow-[0_1px_2px_rgba(10,10,10,0.04)]",
    button: "h-10 px-5 text-sm",
  },
} as const;

export function SearchForm({
  id = "site-search",
  defaultValue = "",
  size = "sm",
  className = "",
  placeholder = "Search accessories",
  showButton = false,
  hiddenFields,
}: SearchFormProps) {
  const styles = sizeClasses[size];
  const router = useRouter();
  const sp = useSearchParams();
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const q = String(fd.get("q") || "").trim();
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    // preserve existing filters when searching from search page context
    if (hiddenFields) {
      for (const [k, v] of Object.entries(hiddenFields)) {
        const vals = Array.isArray(v) ? v : v ? [v] : [];
        for (const val of vals) if (val && k !== "q") next.append(k, val);
      }
    } else {
      // preserve current filters if already on search page
      const sort = sp.get("sort");
      const inStock = sp.get("inStock");
      const minPrice = sp.get("minPrice");
      const maxPrice = sp.get("maxPrice");
      for (const c of sp.getAll("category")) next.append("category", c);
      if (sort) next.set("sort", sort);
      if (inStock) next.set("inStock", inStock);
      if (minPrice) next.set("minPrice", minPrice);
      if (maxPrice) next.set("maxPrice", maxPrice);
    }
    startTransition(() => {
      router.push(next.toString() ? `/search?${next.toString()}` : "/search");
    });
  }

  return (
    <form
      action="/search"
      method="get"
      role="search"
      onSubmit={onSubmit}
      className={`relative ${styles.form} ${className}`}
    >
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-stone-400 ${styles.icon}`}
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        id={id}
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder={placeholder}
        autoComplete="off"
        className={`w-full border text-[#0A0A0A] outline-none transition placeholder:text-stone-400 focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/10 ${styles.input}`}
      />
      {showButton ? (
        <button type="submit" disabled={pending} className={`absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded-full bg-[#0D0C0A] font-medium text-white transition hover:bg-[#2a2520] disabled:opacity-60 ${styles.button}`}>
          {pending ? "..." : "Search"}
        </button>
      ) : null}
    </form>
  );
}
