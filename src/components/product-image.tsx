import { isPlaceholderImageUrl, productInitials } from "@/lib/format";

type ProductImageProps = {
  imageUrl: string | null | undefined;
  name: string;
  categoryName?: string | null;
  alt?: string;
  /** Classes for the outer frame (size/aspect/rounding are controlled by the caller). */
  className?: string;
  /** Extra classes for the <img> element (e.g. hover zoom, out-of-stock fade). */
  imgClassName?: string;
  loading?: "lazy" | "eager";
};

/**
 * Reusable product thumbnail. Real photos fill the frame with object-cover.
 * Missing/placeholder images render a designed cream/gold fallback with serif
 * initials and the category label, so placeholders never look broken.
 * The caller controls frame size/aspect/rounding via `className`; the image
 * and fallback always fill it (absolute inset-0).
 */
export function ProductImage({
  imageUrl,
  name,
  categoryName,
  alt,
  className = "",
  imgClassName = "",
  loading = "lazy",
}: ProductImageProps) {
  const showFallback = isPlaceholderImageUrl(imageUrl);

  return (
    <span
      className={`relative block overflow-hidden bg-[#F3EEE7] ${className}`}
      role="img"
      aria-label={alt ?? name}
    >
      {showFallback ? (
        <span
          aria-hidden="true"
          className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-[radial-gradient(circle_at_top_right,_#e9d9a8,_transparent_55%),linear-gradient(140deg,_#FAF7F2,_#EDE4D3)] px-2 text-center"
        >
          <span className="font-serif text-[clamp(1rem,2.5vw,1.75rem)] font-semibold tracking-tight text-[#8a6722]">
            {productInitials(name)}
          </span>
          {categoryName ? (
            <span className="max-w-full truncate text-[8px] font-semibold uppercase tracking-[0.18em] text-stone-500 sm:text-[9px]">
              {categoryName}
            </span>
          ) : null}
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl as string}
          alt={alt ?? name}
          loading={loading}
          className={`absolute inset-0 h-full w-full object-cover ${imgClassName}`}
        />
      )}
    </span>
  );
}
