import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getProductImageUrl } from "@/lib/format";
import { getReviewSummaries, maskReviewerName } from "@/lib/reviews";
import { ProductImage } from "@/components/product-image";
import { ProductPurchasePanel } from "@/components/product-purchase-panel";
import { ProductCard } from "@/components/product-card";
import { ProductReviews } from "@/components/product-reviews";
import { WishlistButton } from "@/components/wishlist-button";

export const instant = false;

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findFirst({
    where: { slug, isActive: true },
    select: { name: true, description: true },
  });

  if (!product) {
    return { title: "Product not found | Accessories Shop" };
  }

  return {
    title: `${product.name} | Accessories Shop`,
    description: product.description,
  };
}

function formatAttributeLabel(key: string): string {
  const spaced = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function attributeEntries(attributes: unknown): [string, string][] {
  if (!attributes || typeof attributes !== "object" || Array.isArray(attributes)) {
    return [];
  }
  return Object.entries(attributes).map(([key, value]) => [
    formatAttributeLabel(key),
    typeof value === "object" && value !== null ? JSON.stringify(value) : String(value),
  ]);
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  await connection();

  const product = await prisma.product.findFirst({
    where: { slug, isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      price: true,
      imageUrl: true,
      attributes: true,
      category: { select: { id: true, name: true, slug: true } },
      variants: {
        where: { isActive: true },
        orderBy: [{ color: "asc" }, { size: "asc" }],
        select: {
          id: true,
          color: true,
          size: true,
          price: true,
          stock: true,
        },
      },
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
        select: { id: true, url: true, isPrimary: true, sortOrder: true },
      },
    },
  });

  if (!product) {
    notFound();
  }

  const [relatedRaw, approvedReviews, currentUser] = await Promise.all([
    prisma.product.findMany({
      where: {
        isActive: true,
        categoryId: product.category.id,
        id: { not: product.id },
      },
      orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
      take: 4,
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
    }),
    prisma.review.findMany({
      where: { productId: product.id, status: "APPROVED" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        rating: true,
        title: true,
        comment: true,
        createdAt: true,
        orderId: true,
        user: { select: { name: true } },
      },
    }),
    getCurrentUser(),
  ]);

  const ownReview = currentUser
    ? await prisma.review.findUnique({
        where: { userId_productId: { userId: currentUser.id, productId: product.id } },
        select: { id: true, rating: true, title: true, comment: true, status: true },
      })
    : null;

  const relatedSummaries = await getReviewSummaries(relatedRaw.map((p) => p.id));
  const related = relatedRaw.map((p) => ({ ...p, reviewSummary: relatedSummaries.get(p.id) ?? null }));

  const approvedCount = approvedReviews.length;
  const averageRating = approvedCount > 0
    ? Math.round((approvedReviews.reduce((sum, r) => sum + r.rating, 0) / approvedCount) * 10) / 10
    : 0;

  const isOutOfStock = !product.variants.some((variant) => variant.stock > 0);
  const details = attributeEntries(product.attributes);
  const galleryUrls = (product.images.length > 0 ? product.images.map((img) => img.url) : [product.imageUrl]).filter((u): u is string => !!u);
  const primaryImage = galleryUrls[0] ?? product.imageUrl;
  const imageUrl = getProductImageUrl(primaryImage, product.name);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-stone-500">
        <Link href="/" className="transition-colors hover:text-[#0A0A0A]">Home</Link>
        <span aria-hidden="true" className="text-stone-300">/</span>
        <Link href={`/category/${product.category.slug}`} className="transition-colors hover:text-[#0A0A0A]">{product.category.name}</Link>
        <span aria-hidden="true" className="text-stone-300">/</span>
        <span className="truncate text-stone-800">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div>
          <div className="overflow-hidden rounded-[2rem] border border-[#e7e1d8] bg-[#F3EEE7] shadow-[0_10px_40px_rgba(10,10,10,0.05)]">
            <ProductImage
              imageUrl={primaryImage}
              name={product.name}
              categoryName={product.category.name}
              className="aspect-[4/5] w-full"
              imgClassName={isOutOfStock ? "opacity-70 grayscale" : ""}
              loading="eager"
            />
          </div>
          <div className="mt-4 grid grid-cols-4 gap-3">
            {(galleryUrls.length > 0 ? galleryUrls : [product.imageUrl]).slice(0, 8).map((url, i) => (
              <ProductImage
                key={`${url ?? 'none'}-${i}`}
                imageUrl={url}
                name={product.name}
                categoryName={i === 0 ? product.category.name : undefined}
                alt={`${product.name} image ${i + 1}`}
                className={`aspect-square w-full rounded-2xl border ${i === 0 ? "border-[#C9A24B]" : "border-[#e7e1d8]"} ${i === 0 ? "" : "opacity-80"}`}
              />
            ))}
          </div>
        </div>

        <div className="lg:py-2">
          <div className="flex items-center justify-between gap-3">
            <Link
              href={`/category/${product.category.slug}`}
              className="inline-flex items-center rounded-full border border-[#eadcae] bg-[#FBF6E8] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8a6722] transition-colors hover:bg-[#f6efda]"
            >
              {product.category.name}
            </Link>
            <WishlistButton productId={product.id} />
          </div>
          <h1 className="mt-4 font-serif text-4xl leading-[1.05] tracking-tight text-[#0A0A0A] sm:text-5xl">{product.name}</h1>
          {isOutOfStock ? (
            <span className="mt-4 inline-flex items-center rounded-full bg-red-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-red-700 ring-1 ring-red-200">
              Out of stock
            </span>
          ) : null}
          <p className="mt-5 max-w-xl text-base leading-7 text-stone-600">{product.description}</p>

          <ProductPurchasePanel
            productId={product.id}
            productName={product.name}
            imageUrl={imageUrl}
            basePrice={product.price}
            variants={product.variants.map((variant) => ({
              id: variant.id,
              color: variant.color,
              size: variant.size,
              price: variant.price,
              stock: variant.stock,
            }))}
          />

          {details.length > 0 ? (
            <div className="mt-10 border-t border-[#e7e1d8] pt-8">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.24em] text-stone-500">Product details</h2>
              <dl className="mt-4 divide-y divide-[#ece6db] rounded-2xl border border-[#e7e1d8] bg-white">
                {details.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 px-4 py-3.5 text-sm sm:px-5">
                    <dt className="text-stone-500">{label}</dt>
                    <dd className="text-right font-medium text-[#0A0A0A]">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
        </div>
      </div>

      <ProductReviews
        productId={product.id}
        productSlug={product.slug}
        averageRating={averageRating}
        approvedCount={approvedCount}
        reviews={approvedReviews.map((r) => ({
          id: r.id,
          rating: r.rating,
          title: r.title,
          comment: r.comment,
          createdAt: r.createdAt.toISOString(),
          reviewerName: maskReviewerName(r.user.name),
          verified: !!r.orderId,
        }))}
        currentUser={currentUser ? { id: currentUser.id, name: currentUser.name } : null}
        ownReview={ownReview ? { id: ownReview.id, rating: ownReview.rating, title: ownReview.title, comment: ownReview.comment, status: ownReview.status } : null}
      />

      {related.length > 0 ? (
        <section className="mt-16 border-t border-[#e7e1d8] pt-12 sm:mt-20">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">You may also like</p>
              <h2 className="mt-3 font-serif text-3xl tracking-tight text-[#0A0A0A]">More from {product.category.name}</h2>
            </div>
            <Link href={`/category/${product.category.slug}`} className="hidden text-sm font-medium text-[#0A0A0A] underline decoration-[#C9A24B] decoration-2 underline-offset-4 sm:inline-flex">
              View category
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}