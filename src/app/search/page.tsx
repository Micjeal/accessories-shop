import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { ProductCard, type ProductCardData } from "@/components/product-card";
import { SearchForm } from "@/components/search-form";
import { SearchFilters } from "@/components/search-filters";
import { SearchSortForm } from "@/components/search-sort-form";
import { getReviewSummaries } from "@/lib/reviews";

export const metadata: Metadata = {
  title: "Search | Accessories Shop",
};

export const instant = false;

type SearchPageProps = {
  searchParams: Promise<{
    q?: string | string[];
    sort?: string | string[];
    category?: string | string[];
    minPrice?: string | string[];
    maxPrice?: string | string[];
    inStock?: string | string[];
  }>;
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

function asString(v: string | string[] | undefined) {
  return typeof v === "string" ? v : Array.isArray(v) ? (v[0] ?? "") : "";
}
function asStringArray(v: string | string[] | undefined) {
  if (Array.isArray(v)) return v.filter(Boolean);
  if (typeof v === "string" && v) return [v];
  return [];
}

const suggested = ["Leather backpacks", "Watches", "Wireless earbuds", "Sunglasses", "Brass jewelry"];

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

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const query = asString(params.q).trim();
  const sort = asString(params.sort);
  const selectedCategories = asStringArray(params.category);
  const minPrice = asString(params.minPrice).trim();
  const maxPrice = asString(params.maxPrice).trim();
  const inStockOnly = asString(params.inStock) === "1";
  const minPriceNum = minPrice ? Number(minPrice) : NaN;
  const maxPriceNum = maxPrice ? Number(maxPrice) : NaN;
  const hasFilters = selectedCategories.length > 0 || inStockOnly || (Number.isFinite(minPriceNum) && minPriceNum > 0) || (Number.isFinite(maxPriceNum) && maxPriceNum > 0);

  await connection();

  const [categories, recommendedRows] = await Promise.all([
    prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true, _count: { select: { products: { where: { isActive: true } } } } },
    }),
    query.length === 0 && !hasFilters
      ? prisma.product.findMany({
          where: { isActive: true },
          orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
          take: 8,
          select: {
            id: true, name: true, slug: true, price: true, imageUrl: true, isFeatured: true,
            category: { select: { name: true, slug: true } },
            variants: { select: { id: true, color: true, size: true, price: true, stock: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  let products: ProductCardData[] = [];
  if (query.length > 0 || hasFilters) {
    const rows = await prisma.product.findMany({
      where: {
        isActive: true,
        ...(query.length > 0
          ? {
              OR: [
                { name: { contains: query, mode: "insensitive" } },
                { description: { contains: query, mode: "insensitive" } },
                { category: { name: { contains: query, mode: "insensitive" } } },
              ],
            }
          : {}),
        ...(selectedCategories.length > 0 ? { category: { slug: { in: selectedCategories } } } : {}),
        ...(Number.isFinite(minPriceNum) && minPriceNum > 0 ? { price: { gte: minPriceNum } } : {}),
        ...(Number.isFinite(maxPriceNum) && maxPriceNum > 0
          ? { price: { ...(Number.isFinite(minPriceNum) && minPriceNum > 0 ? { gte: minPriceNum } : {}), lte: maxPriceNum } }
          : {}),
        ...(inStockOnly ? { variants: { some: { isActive: true, stock: { gt: 0 } } } } : {}),
      },
      orderBy: getSort(sort),
      take: 60,
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        imageUrl: true,
        isFeatured: true,
        category: { select: { name: true, slug: true } },
        variants: { select: { id: true, color: true, size: true, price: true, stock: true } },
      },
    });
    const summaries = await getReviewSummaries(rows.map((p) => p.id));
    products = rows.map((p) => ({ ...p, reviewSummary: summaries.get(p.id) ?? null }));
  } else {
    const summaries = await getReviewSummaries(recommendedRows.map((p) => p.id));
    products = recommendedRows.map((p) => ({ ...p, reviewSummary: summaries.get(p.id) ?? null }));
  }

  const activeFilterCount = selectedCategories.length + (inStockOnly ? 1 : 0) + (minPrice ? 1 : 0) + (maxPrice ? 1 : 0);

  return (
    <div className="bg-[#FAF7F0]">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mx-auto max-w-3xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8B7332]">Search &amp; discovery</p>
          <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A] sm:text-5xl">
            {query ? <>Results for <span className="text-[#8B7332]">"{query}"</span></> : "Find your accessory"}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-stone-600 sm:text-base">
            Search by product name, description, or category - curated for everyday life in Kampala.
          </p>
          <div className="mx-auto mt-7 max-w-2xl">
            <SearchForm
              id="search-page-input"
              defaultValue={query}
              size="lg"
              showButton
              placeholder="Search watches, bags, earbuds, jewelry..."
              hiddenFields={{ sort: sort || undefined, category: selectedCategories, minPrice: minPrice || undefined, maxPrice: maxPrice || undefined, inStock: inStockOnly ? "1" : undefined }}
            />
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <span className="mr-1 text-xs font-medium uppercase tracking-[0.16em] text-stone-500">Suggested</span>
            {suggested.map((term) => (
              <Link key={term} href={`/search?q=${encodeURIComponent(term)}`} className="inline-flex items-center rounded-full border border-[#E8E2D5] bg-white px-4 py-2 text-sm text-stone-700 transition hover:border-[#8B7332]/40 hover:text-[#8B7332]">
                {term}
              </Link>
            ))}
          </div>
        </header>

        <div className="mt-10 grid gap-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:h-[calc(100vh-8rem)] lg:overflow-hidden">
          <SearchFilters categories={categories} />

          <section className="min-w-0 lg:h-full lg:overflow-hidden lg:flex lg:flex-col">
            {query.length === 0 && !hasFilters ? (
              <>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">Trending now</p>
                    <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-3xl font-medium tracking-tight text-[#0D0C0A] sm:text-4xl">Recommended accessories</h2>
                    <p className="mt-2 text-sm text-stone-600">Popular picks from our Kampala collection.</p>
                  </div>
                  <Link href="/" className="text-sm font-medium text-[#0D0C0A] underline decoration-[#8B7332] decoration-2 underline-offset-4">Browse all</Link>
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-4 border-b border-[#E8E2D5] pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">Search results</p>
                  <p className="mt-2 text-sm text-stone-600">
                    {products.length} {products.length === 1 ? "product" : "products"} found
                    {query ? <> for <span className="font-medium text-[#0D0C0A]">"{query}"</span></> : null}
                    {activeFilterCount > 0 ? <span className="text-stone-500"> · {activeFilterCount} filter{activeFilterCount === 1 ? "" : "s"} applied</span> : null}
                  </p>
                </div>
                <SearchSortForm />
              </div>
            )}

            {(query.length > 0 || hasFilters) && products.length === 0 ? (
              <div className="mt-8 rounded-[20px] border border-dashed border-[#D9D1C2] bg-white px-6 py-14 text-center">
                <p className="font-[family-name:var(--font-cormorant)] text-3xl font-medium text-[#0D0C0A]">No products found{query ? <> for "{query}"</> : ""}</p>
                <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-stone-600">Try a different keyword, adjust filters, or clear them.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Link href="/search" className="inline-flex h-11 items-center rounded-full border border-[#D9D1C2] bg-white px-6 text-sm font-medium text-stone-700 hover:border-[#8B7332]/40">Clear all</Link>
                  <Link href="/" className="inline-flex h-11 items-center rounded-full bg-[#0D0C0A] px-6 text-sm font-medium text-white hover:bg-[#2a2520]">Back to shop</Link>
                </div>
              </div>
            ) : (
              <div className="mt-6 max-h-[70vh] overflow-y-auto pr-1 sm:pr-2 lg:max-h-none lg:min-h-0 lg:flex-1">
                <div className="grid grid-cols-2 gap-3 pb-2 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
