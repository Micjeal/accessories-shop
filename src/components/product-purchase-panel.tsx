"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/lib/cart";
import { formatUGX } from "@/lib/format";

export type PurchaseVariant = {
  id: string;
  color: string;
  size: string;
  price: number;
  stock: number;
};

type ProductPurchasePanelProps = {
  productId: string;
  productName: string;
  imageUrl: string;
  basePrice: number;
  variants: PurchaseVariant[];
  onColorChange?: (color: string | null) => void;
  whatsappNumber?: string | null;
};

function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}

export function ProductPurchasePanel({
  productId,
  productName,
  imageUrl,
  basePrice,
  variants,
  onColorChange,
  whatsappNumber,
}: ProductPurchasePanelProps) {
  const { addItem } = useCart();
  const colors = useMemo(() => unique(variants.map((variant) => variant.color)), [variants]);
  const sizes = useMemo(() => unique(variants.map((variant) => variant.size)), [variants]);

  const initialVariant = variants.find((variant) => variant.stock > 0) ?? variants[0] ?? null;

  const [selectedColor, setSelectedColor] = useState<string | null>(
    initialVariant?.color ?? null,
  );
  const [selectedSize, setSelectedSize] = useState<string | null>(initialVariant?.size ?? null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onColorChange?.(selectedColor);
  }, [selectedColor, onColorChange]);

  useEffect(() => {
    return () => {
      if (addedTimer.current !== null) {
        clearTimeout(addedTimer.current);
      }
    };
  }, []);

  function clearAddedFeedback() {
    setAdded(false);
    if (addedTimer.current !== null) {
      clearTimeout(addedTimer.current);
      addedTimer.current = null;
    }
  }

  const selectedVariant = useMemo(() => {
    if (!selectedColor || !selectedSize) return null;
    return (
      variants.find(
        (variant) => variant.color === selectedColor && variant.size === selectedSize,
      ) ?? null
    );
  }, [selectedColor, selectedSize, variants]);

  const inStock = selectedVariant ? selectedVariant.stock > 0 : false;
  const currentStock = selectedVariant?.stock ?? 0;
  const currentPrice =
    selectedVariant?.price ??
    (variants.length > 0 ? Math.min(...variants.map((variant) => variant.price)) : basePrice);
  const displayQuantity = inStock ? Math.min(quantity, currentStock) : 0;

  function chooseColor(color: string) {
    if (color === selectedColor) return;
    // Prefer keeping the current size; otherwise switch to any in-stock variant of this color.
    const next =
      variants.find(
        (variant) =>
          variant.color === color && variant.size === selectedSize && variant.stock > 0,
      ) ?? variants.find((variant) => variant.color === color && variant.stock > 0);
    if (!next) return;
    setSelectedColor(next.color);
    setSelectedSize(next.size);
    setQuantity(1);
    clearAddedFeedback();
  }

  function chooseSize(size: string) {
    if (size === selectedSize) return;
    // Prefer keeping the current color; otherwise switch to any in-stock variant of this size.
    const next =
      variants.find(
        (variant) =>
          variant.size === size && variant.color === selectedColor && variant.stock > 0,
      ) ?? variants.find((variant) => variant.size === size && variant.stock > 0);
    if (!next) return;
    setSelectedColor(next.color);
    setSelectedSize(next.size);
    setQuantity(1);
    clearAddedFeedback();
  }

  function decreaseQuantity() {
    setQuantity((current) => Math.max(1, Math.min(current, currentStock) - 1));
    clearAddedFeedback();
  }

  function increaseQuantity() {
    setQuantity((current) => Math.min(currentStock, Math.min(current, currentStock) + 1));
    clearAddedFeedback();
  }

  function handleAddToCart() {
    if (!selectedVariant || !inStock) return;
    const quantityToAdd = Math.min(quantity, currentStock);
    if (quantityToAdd < 1) return;

    addItem({
      variantId: selectedVariant.id,
      productId,
      productName,
      variantLabel: `${selectedVariant.color} / ${selectedVariant.size}`,
      price: selectedVariant.price,
      imageUrl,
      quantity: quantityToAdd,
    });

    setAdded(true);
    if (addedTimer.current !== null) {
      clearTimeout(addedTimer.current);
    }
    addedTimer.current = setTimeout(() => {
      setAdded(false);
      addedTimer.current = null;
    }, 2500);
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
        <p className="text-3xl font-semibold tracking-tight text-[#0A0A0A] sm:text-4xl">
          <span className="text-[#8a6722]">{formatUGX(currentPrice)}</span>
        </p>
        {selectedVariant ? (
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] ${
              inStock ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200" : "bg-red-50 text-red-700 ring-1 ring-red-200"
            }`}
          >
            {inStock
              ? currentStock <= 3
                ? `Only ${currentStock} left in stock`
                : `${currentStock} in stock`
              : "Out of stock"}
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-red-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-red-700 ring-1 ring-red-200">
            Out of stock
          </span>
        )}
      </div>

      {selectedVariant ? (
        <p className="mt-3 text-sm text-stone-600">
          <span className="font-medium text-[#0A0A0A]">Selected: {selectedVariant.color} · {selectedVariant.size}</span>
        </p>
      ) : null}

      {variants.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-[#e7e1d8] bg-[#FAF7F2] px-4 py-3 text-sm text-stone-600">
          This product is currently unavailable.
        </p>
      ) : (
        <>
          {colors.length > 0 ? (
            <fieldset className="mt-7">
              <legend className="text-xs font-semibold uppercase tracking-[0.2em] text-stone-500">
                Color <span className="ml-2 normal-case tracking-normal text-stone-700">{selectedColor ?? "Select"}</span>
              </legend>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {colors.map((color) => {
                  const available = variants.some(
                    (variant) => variant.color === color && variant.stock > 0,
                  );
                  const isSelected = color === selectedColor;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => chooseColor(color)}
                      disabled={!available}
                      aria-pressed={isSelected}
                      title={available ? undefined : "Out of stock"}
                      className={`inline-flex min-h-11 items-center justify-center rounded-full border px-4 text-sm font-medium transition ${
                        isSelected
                          ? "border-[#C9A24B] bg-[#0A0A0A] text-white ring-2 ring-[#C9A24B]/25"
                          : "border-[#d8d0c2] bg-white text-stone-800 hover:border-[#0A0A0A]"
                      } disabled:cursor-not-allowed disabled:border-[#e7e1d8] disabled:bg-[#f6f2ea] disabled:text-stone-400 disabled:line-through`}
                    >
                      {color}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          {sizes.length > 0 ? (
            <fieldset className="mt-6">
              <legend className="text-xs font-semibold uppercase tracking-[0.2em] text-stone-500">
                Size <span className="ml-2 normal-case tracking-normal text-stone-700">{selectedSize ?? "Select"}</span>
              </legend>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {sizes.map((size) => {
                  const available = variants.some(
                    (variant) => variant.size === size && variant.stock > 0,
                  );
                  const isSelected = size === selectedSize;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => chooseSize(size)}
                      disabled={!available}
                      aria-pressed={isSelected}
                      title={available ? undefined : "Out of stock"}
                      className={`inline-flex min-h-11 items-center justify-center rounded-full border px-4 text-sm font-medium transition ${
                        isSelected
                          ? "border-[#C9A24B] bg-[#0A0A0A] text-white ring-2 ring-[#C9A24B]/25"
                          : "border-[#d8d0c2] bg-white text-stone-800 hover:border-[#0A0A0A]"
                      } disabled:cursor-not-allowed disabled:border-[#e7e1d8] disabled:bg-[#f6f2ea] disabled:text-stone-400 disabled:line-through`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          <div className="mt-7">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-stone-500">Quantity</p>
            <div className="mt-3 inline-flex h-12 items-center rounded-full border border-[#d8d0c2] bg-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={decreaseQuantity}
                disabled={!inStock || displayQuantity <= 1}
                className="flex h-full w-12 items-center justify-center rounded-l-full text-lg text-stone-700 transition-colors hover:bg-[#FAF7F2] disabled:cursor-not-allowed disabled:text-stone-300"
              >
                −
              </button>
              <span
                aria-live="polite"
                className="flex w-10 items-center justify-center text-sm font-semibold text-[#0A0A0A]"
              >
                {displayQuantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={increaseQuantity}
                disabled={!inStock || displayQuantity >= currentStock}
                className="flex h-full w-12 items-center justify-center rounded-r-full text-lg text-stone-700 transition-colors hover:bg-[#FAF7F2] disabled:cursor-not-allowed disabled:text-stone-300"
              >
                +
              </button>
            </div>
            {inStock ? (
              <p className="mt-2 text-xs text-stone-500">
                Maximum {currentStock} for this option.
              </p>
            ) : null}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={handleAddToCart}
        disabled={!inStock || displayQuantity < 1}
        className={`mt-8 inline-flex h-13 min-h-[52px] w-full items-center justify-center rounded-full px-6 text-sm font-semibold tracking-wide transition-all disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-500 ${
          added
            ? "bg-emerald-700 text-white hover:bg-emerald-700"
            : "bg-[#0A0A0A] text-white hover:bg-[#2a2520] hover:shadow-[0_10px_30px_rgba(10,10,10,0.12)]"
        }`}
      >
        {added ? "Added to Cart ✓" : "Add to Cart"}
      </button>
      <div aria-live="polite" className="mt-3 min-h-5 text-center text-sm text-stone-500">
        {added ? (
          <span className="font-medium text-emerald-700">
            Added to cart.{" "}
            <Link href="/cart" className="underline decoration-emerald-300 underline-offset-4 hover:text-emerald-900">
              View cart
            </Link>
          </span>
        ) : !selectedVariant || !inStock ? (
          <span>
            {variants.length === 0
              ? "This product is currently unavailable."
              : "This option is out of stock and cannot be added to your cart."}
          </span>
        ) : (
          <span>Delivery details are confirmed after you place your order.</span>
        )}
      </div>

      <div className="mt-6 grid gap-3 rounded-2xl border border-[#e7e1d8] bg-[#FAF7F2] p-4 sm:grid-cols-3 sm:gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0A0A0A]">MoMo accepted</p>
          <p className="mt-1 text-xs leading-5 text-stone-600">MTN &amp; Airtel Money</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0A0A0A]">Kampala delivery</p>
          <p className="mt-1 text-xs leading-5 text-stone-600">Fast local drop-off</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0A0A0A]">Quality checked</p>
          <p className="mt-1 text-xs leading-5 text-stone-600">Selected with care</p>
        </div>
      </div>
    </div>
  );
}