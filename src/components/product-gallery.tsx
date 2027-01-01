"use client";
import { useEffect, useState } from "react";
import { ProductImage } from "@/components/product-image";

export function ProductGallery({
  urls,
  name,
  categoryName,
  outOfStock,
  activeUrl,
}: {
  urls: (string | null)[];
  name: string;
  categoryName: string;
  outOfStock: boolean;
  activeUrl?: string | null;
}) {
  const clean = urls.filter((u): u is string => !!u && u.trim() !== "");
  const images = clean.length > 0 ? clean.slice(0, 8) : [null];
  const [active, setActive] = useState(0);
  const [userPicked, setUserPicked] = useState(false);

  useEffect(() => {
    if (!activeUrl) return;
    setUserPicked(false);
    const idx = images.findIndex((u) => u === activeUrl);
    if (idx >= 0) setActive(idx);
  }, [activeUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = !userPicked && activeUrl ? activeUrl : images[Math.min(active, images.length - 1)];

  return (
    <div>
      <div className="overflow-hidden rounded-[2rem] border border-[#e7e1d8] bg-[#F3EEE7] shadow-[0_10px_40px_rgba(10,10,10,0.05)]">
        <ProductImage
          imageUrl={current}
          name={name}
          categoryName={categoryName}
          className="aspect-[4/5] w-full"
          imgClassName={outOfStock ? "opacity-70 grayscale" : ""}
          loading="eager"
        />
      </div>
      {images.length > 1 ? (
        <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-5">
          {images.map((url, i) => (
            <button
              key={`${url ?? "none"}-${i}`}
              type="button"
              onClick={() => { setActive(i); setUserPicked(true); }}
              className={`overflow-hidden rounded-2xl border transition ${(userPicked ? i === active : (activeUrl ? url === activeUrl : i === active)) ? "border-[#C9A24B] ring-2 ring-[#C9A24B]/20" : "border-[#e7e1d8] opacity-80 hover:opacity-100"}`}
              aria-label={`Show image ${i + 1}`}
              aria-pressed={i === active}
            >
              <ProductImage
                imageUrl={url}
                name={name}
                categoryName={i === 0 ? categoryName : undefined}
                alt={`${name} image ${i + 1}`}
                className="aspect-square w-full"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
