import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { ProductCard } from "@/components/product-card";
import { getReviewSummaries } from "@/lib/reviews";
import { SearchForm } from "@/components/search-form";

export const instant = false;

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string | string[] }>;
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

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await prisma.category.findUnique({
    where: { slug },
    select: { name: true, description: true },
  });

  if (!category) {
    return { title: "Category not found | Accessories Shop" };
  }

  return {
    title: `${category.name} | Accessories Shop`,
    description: category.description ?? `Shop ${category.name} at Accessories Shop.`,
  };
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const sort = typeof sp.sort === "string" ? sp.sort : "";
  await connection();

  const [category, allCategories] = await Promise.all([
    prisma.category.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        imageUrl: true,
        products: {
          where: { isActive: true },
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
        },
      },
    }),
    prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true, _count: { select: { products: { where: { isActive: true } } } } },
    }),
  ]);

  if (!category) {
    notFound();
  }

  const reviewSummaries = await getReviewSummaries(category.products.map((p) => p.id));
  const products = category.products.map((p) => ({ ...p, reviewSummary: reviewSummaries.get(p.id) ?? null }));

  return (
    <div className="bg-[#FAF7F0]">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-stone-500">
          <Link href="/" className="transition-colors hover:text-[#0A0A0A]">Home</Link>
          <span aria-hidden="true" className="text-stone-300">/</span>
          <Link href="/search" className="transition-colors hover:text-[#0A0A0A]">Shop</Link>
          <span aria-hidden="true" className="text-stone-300">/</span>
          <span className="text-stone-800">{category.name}</span>
        </nav>

        <section className="mt-6 overflow-hidden rounded-[24px] border border-[#E8E2D5] bg-white shadow-sm">
          <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="p-6 sm:p-8 lg:p-10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8B7332]">Category</p>
              <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A] sm:text-5xl">{category.name}</h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-stone-600 sm:text-base">
                {category.description || `Explore ${category.name.toLowerCase()} selected for everyday style in Kampala.`}
              </p>
              <div className="mt-6 max-w-xl">
                <SearchForm id="category-search" size="lg" showButton placeholder={`Search accessories (e.g. ${category.name.toLowerCase()})...`} />
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {allCategories.slice(0, 6).map((c) => (
                  <Link key={c.id} href={`/category/${c.slug}`} className={`inline-flex items-center rounded-full border px-4 py-2 text-sm transition ${c.slug === category.slug ? "border-[#0D0C0A] bg-[#0D0C0A] text-white" : "border-[#E8E2D5] bg-[#FAF7F0] text-stone-700 hover:border-[#8B7332]/40 hover:text-[#8B7332]"}`}>
                    {c.name}
                  </Link>
                ))}
              </div>
            </div>
            <div className="relative min-h-[220px] border-t border-[#E8E2D5] bg-[#F3EEE7] lg:min-h-full lg:border-l lg:border-t-0">
              {category.imageUrl ? (
                <img src={category.imageUrl} alt={category.name} className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_top,_#efe6d3,_#f6f1e8)]">
                  <span className="font-[family-name:var(--font-cormorant)] text-5xl text-[#8B7332]/30">{category.name.slice(0, 1)}</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent lg:bg-gradient-to-r" />
              <div className="absolute bottom-4 left-4 rounded-full bg-white/92 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D0C0A] shadow-sm">
                {products.length} {products.length === 1 ? "product" : "products"}
              </div>
            </div>
          </div>
        </section>

        <div className="mt-8 grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start lg:h-[calc(100vh-8rem)] lg:overflow-hidden">
          <aside className="rounded-[20px] border border-[#E8E2D5] bg-white p-5 shadow-sm lg:h-full lg:overflow-hidden">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">Collections</p>
            <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-2xl font-medium text-[#0D0C0A]">Browse categories</h2>
            <div className="mt-4 space-y-1 max-h-[240px] overflow-y-auto pr-1 lg:max-h-[calc(100%-3.5rem)]">
              {allCategories.map((c) => {
                const active = c.slug === category.slug;
                return (
                  <Link key={c.id} href={`/category/${c.slug}`} className={`flex items-center justify-between rounded-xl px-3 py-3 text-sm transition ${active ? "bg-[#FAF7F0] text-[#0D0C0A]" : "text-stone-700 hover:bg-[#FAF7F0] hover:text-[#0D0C0A]"}`}>
                    <span className="flex items-center gap-3">
                      <span className={`h-5 w-0.5 rounded-full ${active ? "bg-[#8B7332]" : "bg-transparent"}`} />
                      {c.name}
                    </span>
                    <span className={`text-xs ${active ? "text-[#8B7332]" : "text-stone-500"}`}>{c._count.products}</span>
                  </Link>
                );
              })}
            </div>
          </aside>

          <section className="min-w-0 lg:h-full lg:overflow-hidden lg:flex lg:flex-col">
            <div className="flex flex-col gap-4 border-b border-[#E8E2D5] pb-6 sm:flex-row sm:items-end sm:justify-between lg:shrink-0">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">Shop the collection</p>
                <p className="mt-2 text-sm text-stone-600">
                  {products.length} {products.length === 1 ? "product" : "products"} in <span className="font-medium text-[#0D0C0A]">{category.name}</span>
                </p>
              </div>
              {products.length > 0 ? (
                <form action={`/category/${slug}`} method="get" className="flex items-center gap-3">
                  <label htmlFor="category-sort" className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Sort</label>
                  <select
                    id="category-sort"
                    name="sort"
                    defaultValue={sort}
                    className="h-10 rounded-full border border-[#D9D1C2] bg-white px-4 text-sm text-stone-800 outline-none focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/10"
                  >
                    <option value="">Featured</option>
                    <option value="price-asc">Price: low to high</option>
                    <option value="price-desc">Price: high to low</option>
                    <option value="name">Name</option>
                  </select>
                  <button type="submit" className="inline-flex h-10 items-center rounded-full border border-[#0D0C0A] px-4 text-sm font-medium text-[#0D0C0A] transition-colors hover:bg-[#0D0C0A] hover:text-white">
                    Apply
                  </button>
                </form>
              ) : null}
            </div>

            {products.length === 0 ? (
              <div className="mt-8 rounded-[20px] border border-dashed border-[#D9D1C2] bg-white px-6 py-14 text-center">
                <p className="font-[family-name:var(--font-cormorant)] text-3xl font-medium text-[#0D0C0A]">No products in this category yet.</p>
                <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-stone-600">Browse other categories or check back soon for new arrivals.</p>
                <Link href="/" className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-[#0D0C0A] px-6 text-sm font-medium text-white transition-colors hover:bg-[#2a2520]">
                  Back to shop
                </Link>
              </div>
            ) : (
              <div className="mt-6 max-h-[70vh] overflow-y-auto pr-1 sm:pr-2 lg:max-h-none lg:min-h-0 lg:flex-1">
                <div className="grid grid-cols-2 gap-3 pb-2 sm:gap-4 xl:grid-cols-4 2xl:grid-cols-5">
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
