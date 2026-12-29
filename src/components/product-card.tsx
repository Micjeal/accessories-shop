import Link from "next/link";
import { formatUGX } from "@/lib/format";
import { ProductImage } from "@/components/product-image";
import { WishlistButton } from "@/components/wishlist-button";

export type ProductCardData = {
  id: string;
  name: string;
  slug: string;
  price: number;
  imageUrl: string | null;
  isFeatured?: boolean;
  category: {
    name: string;
    slug: string;
  };
  variants: {
    stock: number;
  }[];
  reviewSummary?: { average: number; count: number } | null;
};

export function ProductCard({ product }: { product: ProductCardData }) {
  const isOutOfStock = !product.variants.some((variant) => variant.stock > 0);

  return (
    <Link
      href={`/product/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-[0_1px_2px_rgba(10,10,10,0.04)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(10,10,10,0.08)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A24B]/50"
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-[#F3EEE7]">
        <ProductImage
          imageUrl={product.imageUrl}
          name={product.name}
          categoryName={product.category.name}
          className="absolute inset-0 h-full w-full"
          imgClassName={`transition duration-500 ease-out group-hover:scale-[1.04] ${
            isOutOfStock ? "opacity-65 grayscale" : ""
          }`}
        />
        <div className="absolute right-3 top-3 z-10">
          <WishlistButton productId={product.id} />
        </div>
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          {isOutOfStock ? (
            <span className="rounded-full bg-[#0A0A0A]/88 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white">
              Out of stock
            </span>
          ) : product.isFeatured ? (
            <span className="rounded-full bg-white/92 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0A0A0A] shadow-sm">
              Best seller
            </span>
          ) : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-stone-500">
          {product.category.name}
        </p>
        <h3 className="mt-2 line-clamp-2 font-serif text-lg leading-snug text-[#0A0A0A] sm:text-[1.15rem]">
          {product.name}
        </h3>
        {product.reviewSummary && product.reviewSummary.count > 0 ? (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-stone-600">
            <span aria-hidden="true" className="text-[#C9A24B]">{"★".repeat(Math.round(product.reviewSummary.average))}{"☆".repeat(5 - Math.round(product.reviewSummary.average))}</span>
            <span className="sr-only">Rated {product.reviewSummary.average.toFixed(1)} out of 5</span>
            <span>{product.reviewSummary.average.toFixed(1)} ({product.reviewSummary.count})</span>
          </div>
        ) : null}
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <p className="text-sm font-semibold tracking-wide text-[#8a6722] sm:text-base">
            {formatUGX(product.price)}
          </p>
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-stone-400 transition-colors group-hover:text-[#0A0A0A]">
            View
          </span>
        </div>
      </div>
    </Link>
  );
}
