"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ProductGallery } from "@/components/product-gallery";
import { ProductPurchasePanel, type PurchaseVariant } from "@/components/product-purchase-panel";

const COLOR_IMAGES: Record<string, string> = {
  black: "https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=1200&h=1200&fit=crop&auto=format&q=80",
  white: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=1200&h=1200&fit=crop&auto=format&q=80",
  brown: "https://images.unsplash.com/photo-1627123424574-724758594e93?w=1200&h=1200&fit=crop&auto=format&q=80",
  tan: "https://images.unsplash.com/photo-1594223274512-ad4803739b7c?w=1200&h=1200&fit=crop&auto=format&q=80",
  navy: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=1200&h=1200&fit=crop&auto=format&q=80",
  blue: "https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=1200&h=1200&fit=crop&auto=format&q=80",
  "sky blue": "https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=1200&h=1200&fit=crop&auto=format&q=80",
  red: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=1200&h=1200&fit=crop&auto=format&q=80",
  burgundy: "https://images.unsplash.com/photo-1591561954557-26941169b49e?w=1200&h=1200&fit=crop&auto=format&q=80",
  pink: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1200&h=1200&fit=crop&auto=format&q=80",
  "rose gold": "https://images.unsplash.com/photo-1611652022419-a9419f74343d?w=1200&h=1200&fit=crop&auto=format&q=80",
  green: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=1200&h=1200&fit=crop&auto=format&q=80",
  olive: "https://images.unsplash.com/photo-1544816155-12df9643f363?w=1200&h=1200&fit=crop&auto=format&q=80",
  mint: "https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?w=1200&h=1200&fit=crop&auto=format&q=80",
  yellow: "https://images.unsplash.com/photo-1521369909029-2afed882baee?w=1200&h=1200&fit=crop&auto=format&q=80",
  orange: "https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=1200&h=1200&fit=crop&auto=format&q=80",
  purple: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=1200&h=1200&fit=crop&auto=format&q=80",
  lavender: "https://images.unsplash.com/photo-1602751584552-8ba73aad10e1?w=1200&h=1200&fit=crop&auto=format&q=80",
  gray: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=1200&h=1200&fit=crop&auto=format&q=80",
  silver: "https://images.unsplash.com/photo-1522312346375-d1a52e2b99b3?w=1200&h=1200&fit=crop&auto=format&q=80",
  gold: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=1200&h=1200&fit=crop&auto=format&q=80",
  beige: "https://images.unsplash.com/photo-1594223274512-ad4803739b7c?w=1200&h=1200&fit=crop&auto=format&q=80",
  cream: "https://images.unsplash.com/photo-1544816155-12df9643f363?w=1200&h=1200&fit=crop&auto=format&q=80",
  teal: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=1200&h=1200&fit=crop&auto=format&q=80",
};

function imageForColor(color: string | null, fallback: string | null): string | null {
  if (!color) return fallback;
  const key = color.trim().toLowerCase();
  return COLOR_IMAGES[key] ?? fallback;
}

export function ProductPurchaseSection({
  productId,
  productName,
  imageUrl,
  galleryUrls,
  categoryName,
  basePrice,
  variants,
  whatsappNumber,
  children,
}: {
  productId: string;
  productName: string;
  imageUrl: string;
  galleryUrls: (string | null)[];
  categoryName: string;
  basePrice: number;
  variants: PurchaseVariant[];
  whatsappNumber?: string | null;
  children?: ReactNode;
}) {
  const initial = variants.find((v) => v.stock > 0) ?? variants[0] ?? null;
  const [selectedColor, setSelectedColor] = useState<string | null>(initial?.color ?? null);

  const colors = useMemo(() => Array.from(new Set(variants.map((v) => v.color))), [variants]);
  const base = useMemo(() => (galleryUrls.filter(Boolean) as string[]), [galleryUrls]);

  const activeUrl = useMemo(() => {
    if (!selectedColor) return imageUrl;
    const colorIndex = colors.indexOf(selectedColor);
    // If product has one image per color (seeded), use it.
    if (colorIndex >= 0 && base.length > 1 && colorIndex < base.length) return base[colorIndex];
    return imageForColor(selectedColor, imageUrl);
  }, [selectedColor, colors, base, imageUrl]);

  const allImages = useMemo(() => {
    if (base.length > 1) return base.slice(0, 8);
    const colorUrl = imageForColor(selectedColor, null);
    if (colorUrl && !base.includes(colorUrl)) return [colorUrl, ...base].slice(0, 8);
    return base;
  }, [base, selectedColor]);

  return (
    <>
      <ProductGallery
        urls={allImages.length > 0 ? allImages : [imageUrl]}
        name={productName}
        categoryName={categoryName}
        outOfStock={!variants.some((v) => v.stock > 0)}
        activeUrl={activeUrl}
      />
      <div className="lg:py-2">
        {children}
        <ProductPurchasePanel
          productId={productId}
          productName={productName}
          imageUrl={activeUrl || imageUrl}
          basePrice={basePrice}
          variants={variants}
          onColorChange={setSelectedColor}
          whatsappNumber={whatsappNumber}
        />
      </div>
    </>
  );
}
