import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { ProductCard } from "@/components/product-card";
import { getReviewSummaries } from "@/lib/reviews";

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

  const category = await prisma.category.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      description: true,
      products: {
        where: { isActive: true },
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
      },
    },
  });

  if (!category) {
    notFound();
  }

  const reviewSummaries = await getReviewSummaries(category.products.map((p) => p.id));
  const products = category.products.map((p) => ({ ...p, reviewSummary: reviewSummaries.get(p.id) ?? null }));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-stone-500">
        <Link href="/" className="transition-colors hover:text-[#0A0A0A]">Home</Link>
        <span aria-hidden="true" className="text-stone-300">/</span>
        <span className="text-stone-800">{category.name}</span>
      </nav>

      <header className="mt-6 max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Category</p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A] sm:text-5xl">{category.name}</h1>
        {category.description ? (
          <p className="mt-4 max-w-2xl text-sm leading-7 text-stone-600 sm:text-base">{category.description}</p>
        ) : null}
      </header>

      <div className="mt-8 flex flex-col gap-4 border-t border-[#e7e1d8] pt-6 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-sm text-stone-600">
          {category.products.length} {category.products.length === 1 ? "product" : "products"}
        </p>
        {category.products.length > 0 ? (
          <form action={`/category/${slug}`} method="get" className="flex items-center gap-3">
            <label htmlFor="category-sort" className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Sort</label>
            <select
              id="category-sort"
              name="sort"
              defaultValue={sort}
              className="h-10 rounded-full border border-[#d8d0c2] bg-white px-4 text-sm text-stone-800 outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15"
            >
              <option value="">Featured</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="name">Name</option>
            </select>
            <button type="submit" className="inline-flex h-10 items-center rounded-full border border-[#0A0A0A] px-4 text-sm font-medium text-[#0A0A0A] transition-colors hover:bg-[#0A0A0A] hover:text-white">
              Apply
            </button>
          </form>
        ) : null}
      </div>

      {products.length === 0 ? (
        <div className="mt-8 rounded-[2rem] border border-dashed border-[#d8d0c2] bg-white px-6 py-14 text-center">
          <p className="font-serif text-2xl text-[#0A0A0A]">No products in this category yet.</p>
          <p className="mt-2 text-sm text-stone-600">Browse other categories or check back soon.</p>
          <Link href="/" className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-[#0A0A0A] px-6 text-sm font-medium text-white transition-colors hover:bg-[#2a2520]">
            Back to shop
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
          {category.products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}