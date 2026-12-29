import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { ProductCard, type ProductCardData } from "@/components/product-card";
import { SearchForm } from "@/components/search-form";
import { getReviewSummaries } from "@/lib/reviews";

export const metadata: Metadata = {
  title: "Search | Accessories Shop",
};

export const instant = false;

type SearchPageProps = {
  searchParams: Promise<{ q?: string | string[]; sort?: string | string[] }>;
};

function getSort(sort: string) {
  switch (sort) {
    case "price-asc":
      return [{ price: "asc" as const }, { name: "asc" as const }];
    case "price-desc":
      return [{ price: "desc" as const }, { name: "asc" as const }];
    case "name":
      return [{ name: "asc" as const }];
    default:
      return [{ isFeatured: "desc" as const }, { name: "asc" as const }];
  }
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const rawQuery =
    typeof params.q === "string"
      ? params.q
      : Array.isArray(params.q)
        ? (params.q[0] ?? "")
        : "";
  const query = rawQuery.trim();
  const sort = typeof params.sort === "string" ? params.sort : "";

  await connection();

  let products: ProductCardData[] = [];
  if (query.length > 0) {
    const rows = await prisma.product.findMany({
      where: {
        isActive: true,
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { description: { contains: query, mode: "insensitive" } },
          { category: { name: { contains: query, mode: "insensitive" } } },
        ],
      },
      orderBy: getSort(sort),
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        imageUrl: true,
        isFeatured: true,
        category: { select: { name: true, slug: true } },
        variants: { select: { stock: true } },
      },
    });
    const summaries = await getReviewSummaries(rows.map((p) => p.id));
    products = rows.map((p) => ({ ...p, reviewSummary: summaries.get(p.id) ?? null }));
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Search</p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A] sm:text-5xl">
          {query ? `Results for “${query}”` : "Find your accessory"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-stone-600 sm:text-base">
          Search by product name, description, or category.
        </p>
        <div className="mt-6 max-w-xl">
          <SearchForm
            id="search-page-input"
            defaultValue={query}
            size="lg"
            placeholder="Search by name, description or category"
          />
        </div>
      </header>

      {query.length === 0 ? (
        <div className="mt-10 rounded-[2rem] border border-dashed border-[#d8d0c2] bg-white px-6 py-14 text-center">
          <p className="font-serif text-2xl text-[#0A0A0A]">What are you looking for?</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-600">
            Try “watch”, “bag”, “audio”, or a category name to discover something you&apos;ll love.
          </p>
        </div>
      ) : products.length === 0 ? (
        <div className="mt-10 rounded-[2rem] border border-dashed border-[#d8d0c2] bg-white px-6 py-14 text-center">
          <p className="font-serif text-2xl text-[#0A0A0A]">No products found for “{query}”.</p>
          <p className="mt-2 text-sm text-stone-600">Try a different keyword or browse all categories.</p>
          <Link
            href="/"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-[#0A0A0A] px-6 text-sm font-medium text-white transition-colors hover:bg-[#2a2520]"
          >
            Back to shop
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-10 flex flex-col gap-4 border-t border-[#e7e1d8] pt-6 sm:flex-row sm:items-end sm:justify-between">
            <p className="text-sm text-stone-600">
              {products.length} {products.length === 1 ? "product" : "products"} found
            </p>
            <form action="/search" method="get" className="flex items-center gap-3">
              <input type="hidden" name="q" value={query} />
              <label htmlFor="search-sort" className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Sort</label>
              <select
                id="search-sort"
                name="sort"
                defaultValue={sort}
                className="h-10 rounded-full border border-[#d8d0c2] bg-white px-4 text-sm text-stone-800 outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15"
              >
                <option value="">Featured</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
                <option value="name">Name</option>
              </select>
              <button type="submit" className="inline-flex h-10 items-center rounded-full border border-[#0A0A0A] px-4 text-sm font-medium text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors">
                Apply
              </button>
            </form>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}