import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { ProductCard } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";
import { isPlaceholderImageUrl } from "@/lib/format";
import { getReviewSummaries } from "@/lib/reviews";
import { isBannerActiveNow } from "@/lib/marketing";
import { getCurrentUser } from "@/lib/auth";

// Always render fresh product/category data at request time.
export const instant = false;

const trustItems = [
  { title: "MTN & Airtel MoMo", detail: "Pay easily after confirmation" },
  { title: "Kampala delivery", detail: "Fast local delivery options" },
  { title: "Quality checked", detail: "Selected for everyday use" },
  { title: "Cash on delivery", detail: "Available by arrangement" },
];

export default async function HomePage() {
  await connection();
  const user = await getCurrentUser();
  const isLoggedIn = Boolean(user);

  const [categories, productsRaw, banners] = await Promise.all([
    prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true, imageUrl: true, description: true },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      take: 24,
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
    }),
    prisma.banner.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
  ]);

  const now = new Date();
  const activeHeroBanners = banners.filter((b) => b.position === "HERO" && isBannerActiveNow(b, now));
  const activePromoBanners = banners.filter((b) => b.position === "PROMO" && isBannerActiveNow(b, now));
  const heroBanner = activeHeroBanners[0] ?? null;

  const reviewSummaries = await getReviewSummaries(productsRaw.map((p) => p.id));
  const products = productsRaw.map((p) => ({ ...p, reviewSummary: reviewSummaries.get(p.id) ?? null }));

  const trending = products.slice(0, 8);
  const newArrivals = products.slice(4, 12);
  const heroProduct = trending[0] ?? null;

  return (
    <div className="bg-[#FAF7F2]">
      {isLoggedIn ? (
        <section className="mx-auto max-w-6xl px-4 pb-2 pt-6 sm:px-6 sm:pt-8">
          <div className="flex flex-col gap-4 rounded-[1.5rem] border border-[#e7e1d8] bg-white px-5 py-5 shadow-sm sm:flex-row sm:items-end sm:justify-between sm:px-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Shop</p>
              <h1 className="mt-2 font-serif text-3xl tracking-tight text-[#0A0A0A] sm:text-4xl">Find your next accessory</h1>
              <p className="mt-2 text-sm text-stone-600">Browse categories, discover new arrivals, and shop what you love.</p>
            </div>
            <form action="/search" method="get" className="w-full sm:w-auto">
              <label htmlFor="shop-search" className="sr-only">Search products</label>
              <div className="relative">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                <input id="shop-search" name="q" type="search" placeholder="Search products..." className="h-11 w-full rounded-full border border-[#ddd5c9] bg-[#FAF7F2] pl-9 pr-4 text-sm text-[#0A0A0A] placeholder:text-stone-400 outline-none transition focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15 sm:w-[280px]" />
              </div>
            </form>
          </div>
        </section>
      ) : (
        <>
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-6 sm:px-6 sm:pb-14 sm:pt-10">
        <div className="grid gap-6 overflow-hidden rounded-[2rem] border border-[#e7e1d8] bg-[#F3EDE3] shadow-[0_20px_70px_rgba(10,10,10,0.06)] lg:grid-cols-[1.05fr_0.95fr] lg:gap-0">
          <div className="flex flex-col justify-center px-6 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-16">
            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8a6722]">
              Uganda&apos;s accessories destination
            </p>
            <h1 className="mt-5 max-w-xl font-serif text-4xl leading-[1.02] tracking-tight text-[#0A0A0A] sm:text-5xl lg:text-6xl">
              {heroBanner?.title ?? "Accessories Shop"}
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-stone-700 sm:text-lg">
              The finishing touches that make every day feel considered. Shop watches,
              bags, jewelry, phone essentials and more — curated for Kampala life.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={heroBanner?.linkUrl ?? "#products"}
                className="inline-flex h-12 items-center justify-center rounded-full bg-[#0A0A0A] px-7 text-sm font-medium text-white transition-colors hover:bg-[#2a2520]"
              >
                Shop now
              </Link>
              <Link
                href="#categories"
                className="inline-flex h-12 items-center justify-center rounded-full border border-[#cfc5b3] bg-transparent px-7 text-sm font-medium text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] hover:bg-white/50"
              >
                Browse categories
              </Link>
            </div>
            <div className="mt-10 flex items-center gap-6 text-sm text-stone-600">
              <div>
                <p className="font-serif text-2xl text-[#0A0A0A]">{products.length}+</p>
                <p className="mt-1 text-xs uppercase tracking-[0.16em] text-stone-500">Pieces</p>
              </div>
              <div className="h-10 w-px bg-[#d8cfbf]" aria-hidden="true" />
              <div>
                <p className="font-serif text-2xl text-[#0A0A0A]">{categories.length}</p>
                <p className="mt-1 text-xs uppercase tracking-[0.16em] text-stone-500">Categories</p>
              </div>
              <div className="h-10 w-px bg-[#d8cfbf]" aria-hidden="true" />
              <div>
                <p className="font-serif text-2xl text-[#0A0A0A]">UGX</p>
                <p className="mt-1 text-xs uppercase tracking-[0.16em] text-stone-500">Transparent pricing</p>
              </div>
            </div>
          </div>

          <div className="relative min-h-[320px] bg-[#DDD4C6] lg:min-h-full">
            {heroBanner?.imageUrl ? (
              <ProductImage
                imageUrl={heroBanner.imageUrl}
                name={heroBanner.title}
                alt={heroBanner.title}
                className="absolute inset-0 h-full w-full"
                loading="eager"
              />
            ) : heroProduct ? (
              <ProductImage
                imageUrl={heroProduct.imageUrl}
                name={heroProduct.name}
                categoryName={heroProduct.category.name}
                alt="Featured accessories from Accessories Shop"
                className="absolute inset-0 h-full w-full"
                loading="eager"
              />
            ) : (
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_#e8d7a8,_transparent_45%),linear-gradient(135deg,_#d9d0bf,_#b9ad98)]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/35 via-transparent to-transparent lg:bg-gradient-to-r" />
            <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-white/30 bg-white/82 p-4 backdrop-blur sm:bottom-8 sm:left-8 sm:right-auto sm:max-w-xs">
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#8a6722]">The everyday edit</p>
              <p className="mt-2 font-serif text-xl text-[#0A0A0A]">Style, made simple.</p>
              <p className="mt-1 text-sm text-stone-600">Quality accessories for work, weekends and everything in between.</p>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Trust highlights" className="border-y border-[#e7e1d8] bg-white/60">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px bg-[#e7e1d8] px-4 sm:px-6 lg:grid-cols-4">
          {trustItems.map((item) => (
            <div key={item.title} className="bg-[#FAF7F2] px-4 py-5 sm:px-6 sm:py-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0A0A0A]">{item.title}</p>
              <p className="mt-2 text-sm leading-6 text-stone-600">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {activePromoBanners.length > 0 ? (
        <section aria-label="Promotions" className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
          <div className="grid gap-4 md:grid-cols-2">
            {activePromoBanners.map((banner) => (
              <Link key={banner.id} href={banner.linkUrl ?? "/search"} className="group overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(10,10,10,0.08)]">
                {banner.imageUrl ? (
                  <ProductImage imageUrl={banner.imageUrl} name={banner.title} alt={banner.title} className="aspect-[16/7] w-full" imgClassName="transition duration-500 group-hover:scale-[1.02]" />
                ) : (
                  <div className="aspect-[16/7] w-full bg-[linear-gradient(135deg,_#efe6d2,_#dccda9)]" />
                )}
                <div className="p-5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8a6722]">Promotion</p>
                  <h2 className="mt-2 font-serif text-2xl tracking-tight text-[#0A0A0A]">{banner.title}</h2>
                  {banner.subtitle ? <p className="mt-2 text-sm leading-6 text-stone-600">{banner.subtitle}</p> : null}
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

        </>
      )}

      <section id="categories" className="mx-auto max-w-6xl scroll-mt-28 px-4 py-14 sm:px-6 sm:py-18">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Browse by category</p>
            <h2 className="mt-3 font-serif text-3xl tracking-tight text-[#0A0A0A] sm:text-4xl">Find your next favourite</h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-stone-600">
            From statement pieces to daily essentials, explore the collection by category.
          </p>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/category/${category.slug}`}
              className="group relative flex min-h-[170px] flex-col justify-end overflow-hidden rounded-2xl border border-[#e7e1d8] bg-[#EAE3D8] p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(10,10,10,0.08)] sm:min-h-[220px]"
            >
              {category.imageUrl && !isPlaceholderImageUrl(category.imageUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={category.imageUrl}
                  alt={category.name}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/72 via-[#0A0A0A]/20 to-transparent" />
              <div className="relative">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#eadcae]">Category</p>
                <h3 className="mt-2 font-serif text-2xl leading-tight text-white">{category.name}</h3>
                <span className="mt-3 inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-white/85">
                  Shop now <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section id="products" className="mx-auto max-w-6xl scroll-mt-28 px-4 pb-6 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Trending now</p>
            <h2 className="mt-3 font-serif text-3xl tracking-tight text-[#0A0A0A] sm:text-4xl">Popular picks</h2>
            <p className="mt-2 text-sm text-stone-600">
              {products.length} {products.length === 1 ? "product" : "products"} available, priced in UGX.
            </p>
          </div>
          <Link href="/search" className="text-sm font-medium text-[#0A0A0A] underline decoration-[#C9A24B] decoration-2 underline-offset-4">
            View all products
          </Link>
        </div>

        {trending.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[#d8d0c2] bg-white px-6 py-14 text-center">
            <p className="font-serif text-2xl text-[#0A0A0A]">No products are available right now.</p>
            <p className="mt-2 text-sm text-stone-600">Please check back soon — new accessories are on the way.</p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {trending.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-18">
        <div className="grid gap-6 rounded-[2rem] border border-[#e7e1d8] bg-[#0A0A0A] px-6 py-10 text-white sm:px-10 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#d6bc72]">A little extra</p>
            <h2 className="mt-3 max-w-2xl font-serif text-3xl tracking-tight sm:text-4xl">
              Beautiful accessories, priced for everyday confidence.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-stone-300 sm:text-base">
              Order online, get a confirmation call, and pay with MTN Mobile Money or Airtel Money when you&apos;re ready.
            </p>
          </div>
          <Link
            href="/search"
            className="inline-flex h-12 items-center justify-center rounded-full bg-[#C9A24B] px-7 text-sm font-semibold text-[#0A0A0A] transition-colors hover:bg-[#d8b45f]"
          >
            Shop the collection
          </Link>
        </div>
      </section>

      {newArrivals.length > 0 ? (
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">More to love</p>
              <h2 className="mt-3 font-serif text-3xl tracking-tight text-[#0A0A0A] sm:text-4xl">New arrivals &amp; favourites</h2>
            </div>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}