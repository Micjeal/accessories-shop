import Link from "next/link";
import { connection } from "next/server";
import { ProductCard } from "@/components/product-card";
import { getCatalogCategories, getHomeProducts, getActiveBanners } from "@/lib/catalog";
import { ProductImage } from "@/components/product-image";
import { isPlaceholderImageUrl, formatUGX } from "@/lib/format";
import { getReviewSummaries } from "@/lib/reviews";
import { isBannerActiveNow } from "@/lib/marketing";
import { getCurrentUser } from "@/lib/auth";
import { CategoryCarousel } from "@/components/category-carousel";

export const instant = false;

function dedupeCategories<T extends { name: string; slug: string }>(categories: T[]) {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const c of categories) {
    const name = c.name.replace(/\s+/g, " ").trim();
    const isNumberedCollection = /\bcollection\s+\d+\b/i.test(name);
    const key = name.toLowerCase();
    if (isNumberedCollection || seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}

const quickFilters = [
  { label: "Deals Under UGX 50,000", href: "/search?maxPrice=50000" },
  { label: "Gifts They'll Love", href: "/search?q=gift" },
  { label: "Tech for Less", href: "/search?category=phone-accessories&category=chargers&category=audio" },
  { label: "New in Bags", href: "/category/bags" },
  { label: "Watch Collection", href: "/category/watches" },
  { label: "Local Artisan Jewelry", href: "/category/jewelry" },
];

export default async function HomePage() {
  await connection();
  const user = await getCurrentUser();
  const isLoggedIn = Boolean(user);
  const firstName = user?.name?.trim().split(/\s+/)[0] ?? null;

  const [categoriesRaw, productsRaw, banners] = await Promise.all([
    getCatalogCategories(),
    getHomeProducts(),
    getActiveBanners(),
  ]);

  const categories = dedupeCategories(categoriesRaw);
  const now = new Date();
  const activeHeroBanners = banners.filter((b) => b.position === "HERO" && isBannerActiveNow(b, now));
  const activePromoBanners = banners.filter((b) => b.position === "PROMO" && isBannerActiveNow(b, now));
  const heroBanner = activeHeroBanners[0] ?? null;

  const reviewSummaries = await getReviewSummaries(productsRaw.map((p) => p.id));
  const products = productsRaw.map((p) => ({ ...p, reviewSummary: reviewSummaries.get(p.id) ?? null }));

  const trending = products.slice(0, 8);
  const recommended = products.slice(8, 16).length > 0 ? products.slice(8, 16) : products.slice(0, 4);
  const under100k = products.filter((p) => p.price <= 100000).slice(0, 4);
  const keepShopping = [
    { label: "Watches", category: categories.find((c) => c.slug === "watches") },
    { label: "Audio", category: categories.find((c) => c.slug === "audio") },
    { label: "Wallets", category: categories.find((c) => c.slug === "wallets-belts") },
    { label: "Bags", category: categories.find((c) => c.slug === "bags") },
  ].map((x) => {
    const product = products.find((p) => p.category.slug === x.category?.slug) ?? products[0] ?? null;
    return { label: x.label, href: x.category ? `/category/${x.category.slug}` : "/search", imageUrl: x.category?.imageUrl ?? product?.imageUrl ?? null };
  });
  const essentials = categories.slice(0, 4);
  const bagProduct = products.find((p) => /bag|backpack/i.test(p.name) || /bag/i.test(p.category.slug)) ?? trending[0] ?? null;
  const dealImage = bagProduct?.imageUrl ?? heroBanner?.imageUrl ?? trending[0]?.imageUrl ?? null;

  return (
    <div className="overflow-x-clip bg-[#FAF7F0]">
      <section className="border-b border-[#E8E2D5] bg-[#F3EDE3]">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8B7332]">Shop Kampala</p>
              <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A] sm:text-5xl lg:text-6xl">
                {isLoggedIn && firstName ? <>Welcome back, <span className="text-[#8B7332]">{firstName}.</span></> : <>Style, made for <span className="text-[#8B7332]">Kampala.</span></>}
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-stone-600 sm:text-base">
                Watches, bags, jewelry, audio, and everyday essentials — curated with warm Kampala style and exceptional value.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:pb-2">
              <Link href="/search" className="inline-flex h-11 items-center rounded-full bg-[#0D0C0A] px-6 text-sm font-medium text-white transition hover:bg-[#2a2520]">Shop all</Link>
              <Link href="/search?maxPrice=100000" className="inline-flex h-11 items-center rounded-full border border-[#0D0C0A] bg-transparent px-6 text-sm font-medium text-[#0D0C0A] transition hover:bg-white">Gifts under UGX 100,000</Link>
            </div>
          </div>

          <div className="mt-8 grid items-stretch gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-4">
            <article className="flex h-full flex-col overflow-hidden rounded-[16px] border border-[#E8E2D5] bg-white shadow-sm">
              <div className="p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8B7332]">Deals</p>
                <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-3xl font-medium leading-tight text-[#0D0C0A]">Packs, better.</h2>
                <p className="mt-2 text-sm leading-6 text-stone-600">Save on everyday accessories and gift-ready favorites across Kampala.</p>
              </div>
              <div className="mt-auto px-5 pb-5">
                <div className="aspect-[4/4.2] overflow-hidden rounded-2xl bg-[#F3EEE7]">
                  {dealImage ? <img src={dealImage} alt="Featured deal" className="h-full w-full object-cover" loading="eager" /> : <div className="h-full w-full bg-[#e6dccb]" />}
                </div>
                <Link href="/search?maxPrice=150000" className="mt-4 inline-flex text-sm font-medium text-[#0D0C0A] underline decoration-[#8B7332] decoration-2 underline-offset-4">Shop deals &rarr;</Link>
              </div>
            </article>

            <article className="flex h-full flex-col rounded-[16px] border border-[#E8E2D5] bg-white p-5 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8B7332]">Keep shopping for</p>
              <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-3xl font-medium leading-tight text-[#0D0C0A]">Picked for your style</h2>
              <div className="mt-5 grid grid-cols-2 gap-3">
                {keepShopping.map((item) => (
                  <Link key={item.label} href={item.href} className="group">
                    <div className="aspect-square overflow-hidden rounded-2xl border border-[#EFEAE1] bg-[#F3EEE7]">
                      {item.imageUrl ? <img src={item.imageUrl} alt={item.label} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" loading="lazy" /> : <div className="h-full w-full bg-[#e6dccb]" />}
                    </div>
                    <p className="mt-2 text-sm text-stone-700 group-hover:text-[#0D0C0A]">{item.label}</p>
                  </Link>
                ))}
              </div>
              <Link href="/search" className="mt-auto inline-flex pt-5 text-sm font-medium text-[#0D0C0A] underline decoration-[#8B7332] decoration-2 underline-offset-4">View history &rarr;</Link>
            </article>

            <article className="flex h-full flex-col rounded-[16px] border border-[#E8E2D5] bg-white p-5 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8B7332]">Top picks under UGX 100,000</p>
              <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-3xl font-medium leading-tight text-[#0D0C0A]">Smart gifts, easy wins.</h2>
              <div className="mt-5 space-y-3">
                {(under100k.length ? under100k : products.slice(0, 4)).map((p) => (
                  <Link key={p.id} href={`/product/${p.slug}`} className="flex items-center gap-3 rounded-2xl border border-[#E8E2D5] bg-white p-2.5 transition hover:border-[#d8ccb2]">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#F3EEE7]">
                      {p.imageUrl ? <img src={p.imageUrl} alt={p.name} className="h-full w-full object-cover" loading="lazy" /> : null}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#0D0C0A]">{p.name}</p>
                      <p className="mt-1 text-xs font-semibold text-[#8B7332]">{formatUGX(p.price)}</p>
                    </div>
                  </Link>
                ))}
              </div>
              <Link href="/search?maxPrice=100000" className="mt-auto inline-flex pt-5 text-sm font-medium text-[#0D0C0A] underline decoration-[#8B7332] decoration-2 underline-offset-4">Shop gifts &rarr;</Link>
            </article>

            <article className="flex h-full flex-col overflow-hidden rounded-[16px] border border-[#E8E2D5] bg-white shadow-sm">
              <div className="p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8B7332]">Everyday essentials</p>
                <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-3xl font-medium leading-tight text-[#0D0C0A]">Made for daily carry.</h2>
                <p className="mt-2 text-sm leading-6 text-stone-700">Practical accessories you’ll reach for again and again.</p>
                <Link href="/search" className="mt-4 inline-flex text-sm font-medium text-[#0D0C0A] underline decoration-[#8B7332] decoration-2 underline-offset-4">Explore collection &rarr;</Link>
              </div>
              <div className="mt-auto grid grid-cols-2 gap-3 px-5 pb-5">
                {essentials.map((cat) => (
                  <Link key={cat.id} href={`/category/${cat.slug}`} className="group rounded-2xl border border-[#EFEAE1] bg-[#FAF7F0] p-3">
                    <div className="aspect-[4/3] overflow-hidden rounded-xl bg-[#F3EEE7]">
                      {cat.imageUrl && !isPlaceholderImageUrl(cat.imageUrl) ? <img src={cat.imageUrl} alt={cat.name} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" loading="lazy" /> : <div className="flex h-full items-center justify-center font-[family-name:var(--font-cormorant)] text-3xl text-[#8B7332]/40">{cat.name.slice(0,1)}</div>}
                    </div>
                    <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.12em] text-stone-700">{cat.name}</p>
                  </Link>
                ))}
              </div>
              <div className="px-5 pb-5"><Link href="/search" className="inline-flex text-sm font-medium text-[#0D0C0A] underline decoration-[#8B7332] decoration-2 underline-offset-4">Explore collection &rarr;</Link></div>
            </article>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap gap-2">
          {quickFilters.map((f) => (
            <Link key={f.label} href={f.href} className="inline-flex items-center rounded-full border border-[#E8E2D5] bg-white px-4 py-2.5 text-sm text-stone-700 transition hover:border-[#8B7332]/35 hover:text-[#0D0C0A]">
              {f.label}
            </Link>
          ))}
        </div>
      </section>

      {activePromoBanners.length > 0 ? (
        <section aria-label="Promotions" className="mx-auto max-w-7xl px-4 pb-4 sm:px-6">
          <div className="grid gap-4 md:grid-cols-2">
            {activePromoBanners.slice(0, 2).map((banner) => (
              <Link key={banner.id} href={banner.linkUrl ?? "/search"} className="group overflow-hidden rounded-2xl border border-[#E8E2D5] bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(10,10,10,0.08)]">
                {banner.imageUrl ? (
                  <ProductImage imageUrl={banner.imageUrl} name={banner.title} alt={banner.title} className="aspect-[16/7] w-full" imgClassName="transition duration-500 group-hover:scale-[1.02]" />
                ) : (
                  <div className="aspect-[16/7] w-full bg-[linear-gradient(135deg,_#efe6d2,_#dccda9)]" />
                )}
                <div className="p-5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8B7332]">Promotion</p>
                  <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-2xl font-medium tracking-tight text-[#0D0C0A]">{banner.title}</h2>
                  {banner.subtitle ? <p className="mt-2 text-sm leading-6 text-stone-600">{banner.subtitle}</p> : null}
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section id="products" className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 sm:pb-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">Recommended for you</p>
            <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-3xl font-medium tracking-tight text-[#0D0C0A] sm:text-4xl">Popular picks in Kampala</h2>
            <p className="mt-2 text-sm text-stone-600">Real products from our collection, ready to shop.</p>
          </div>
          <Link href="/search" className="text-sm font-medium text-[#0D0C0A] underline decoration-[#8B7332] decoration-2 underline-offset-4">View all products</Link>
        </div>

        {trending.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[#d8d0c2] bg-white px-6 py-14 text-center">
            <p className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">No products are available right now.</p>
            <p className="mt-2 text-sm text-stone-600">Please check back soon.</p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {trending.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {recommended.length > 0 ? (
          <div className="mt-12">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">More to explore</p>
                <h3 className="mt-2 font-[family-name:var(--font-cormorant)] text-3xl font-medium tracking-tight text-[#0D0C0A]">More picks for you</h3>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {recommended.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <CategoryCarousel categories={categories.slice(0, 12).map(({ id, name, slug, imageUrl }) => ({ id, name, slug, imageUrl }))} />
    </div>
  );
}

