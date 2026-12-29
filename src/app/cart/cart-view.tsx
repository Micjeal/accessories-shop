"use client";

import Link from "next/link";
import { MAX_CART_QUANTITY, useCart } from "@/lib/cart";
import { formatUGX } from "@/lib/format";
import { ProductImage } from "@/components/product-image";

function CartSkeleton() {
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-4">
        {[0, 1].map((index) => (
          <div key={index} className="flex gap-4 rounded-2xl border border-[#e7e1d8] bg-white p-4">
            <div className="h-24 w-24 shrink-0 animate-pulse rounded-xl bg-[#efe9df]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/2 animate-pulse rounded bg-[#efe9df]" />
              <div className="h-3 w-1/3 animate-pulse rounded bg-[#efe9df]" />
              <div className="h-8 w-32 animate-pulse rounded bg-[#f6f2ea]" />
            </div>
          </div>
        ))}
      </div>
      <div className="h-56 rounded-2xl border border-[#e7e1d8] bg-white p-5">
        <div className="h-5 w-32 animate-pulse rounded bg-[#efe9df]" />
        <div className="mt-5 space-y-3">
          <div className="h-4 w-full animate-pulse rounded bg-[#f6f2ea]" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-[#f6f2ea]" />
          <div className="h-11 w-full animate-pulse rounded-full bg-[#efe9df]" />
        </div>
      </div>
    </div>
  );
}

export function CartView() {
  const { items, hydrated, updateQuantity, removeItem, totalItems, totalPrice } = useCart();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Shopping cart</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
          <h1 className="font-serif text-4xl tracking-tight text-[#0A0A0A] sm:text-5xl">Your cart</h1>
          {hydrated && items.length > 0 ? (
            <p className="text-sm text-stone-500">{totalItems} {totalItems === 1 ? "item" : "items"}</p>
          ) : null}
        </div>
      </header>

      {!hydrated ? (
        <CartSkeleton />
      ) : items.length === 0 ? (
        <div className="mt-10 rounded-[2rem] border border-dashed border-[#d8d0c2] bg-white px-6 py-16 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FAF7F2] text-[#8a6722] ring-1 ring-[#e7e1d8]">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-7 w-7">
              <path d="M6 8V6a6 6 0 1 1 12 0v2" />
              <path d="M3 8h18l-1 13H4L3 8Z" />
            </svg>
          </div>
          <h2 className="mt-5 font-serif text-2xl text-[#0A0A0A]">Your cart is empty</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-600">
            Browse the shop and add a few accessories — they&apos;ll show up here.
          </p>
          <Link href="/" className="mt-7 inline-flex h-12 items-center justify-center rounded-full bg-[#0A0A0A] px-7 text-sm font-semibold text-white transition-colors hover:bg-[#2a2520]">
            Continue shopping
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_22rem]">
          <ul className="space-y-4">
            {items.map((item) => {
              const lineTotal = item.price * item.quantity;
              return (
                <li key={item.variantId} className="rounded-2xl border border-[#e7e1d8] bg-white p-4 shadow-[0_1px_2px_rgba(10,10,10,0.04)] sm:p-5">
                  <div className="flex gap-4">
                    <ProductImage
                      imageUrl={item.imageUrl}
                      name={item.productName}
                      className="h-24 w-24 shrink-0 rounded-xl border border-[#ece6db] sm:h-28 sm:w-28"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-stone-500">Accessory</p>
                          <h2 className="mt-1 truncate font-serif text-xl text-[#0A0A0A]">{item.productName}</h2>
                          <p className="mt-1 text-sm text-stone-500">{item.variantLabel}</p>
                          <p className="mt-2 text-sm text-stone-600">{formatUGX(item.price)} each</p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold text-[#8a6722] sm:text-base">{formatUGX(lineTotal)}</p>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex h-10 items-center rounded-full border border-[#d8d0c2] bg-white">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${item.productName}`}
                            onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                            disabled={item.quantity <= 1}
                            className="flex h-full w-10 items-center justify-center rounded-l-full text-base text-stone-700 transition-colors hover:bg-[#FAF7F2] disabled:cursor-not-allowed disabled:text-stone-300"
                          >
                            −
                          </button>
                          <span aria-live="polite" className="flex w-9 items-center justify-center text-sm font-semibold text-[#0A0A0A]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${item.productName}`}
                            onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                            disabled={item.quantity >= MAX_CART_QUANTITY}
                            className="flex h-full w-10 items-center justify-center rounded-r-full text-base text-stone-700 transition-colors hover:bg-[#FAF7F2] disabled:cursor-not-allowed disabled:text-stone-300"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.variantId)}
                          className="rounded-full px-3 py-2 text-sm font-medium text-stone-500 transition-colors hover:bg-red-50 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <aside className="h-fit rounded-2xl border border-[#e7e1d8] bg-white p-6 shadow-[0_1px_2px_rgba(10,10,10,0.04)] lg:sticky lg:top-28">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8a6722]">Summary</p>
            <h2 className="mt-2 font-serif text-2xl text-[#0A0A0A]">Order summary</h2>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3 text-stone-600">
                <dt>Subtotal</dt>
                <dd className="font-medium text-[#0A0A0A]">{formatUGX(totalPrice)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 text-stone-600">
                <dt>Delivery</dt>
                <dd className="text-right text-xs text-stone-500">Confirmed on call</dd>
              </div>
            </dl>
            <div className="mt-5 flex items-baseline justify-between gap-3 border-t border-[#e7e1d8] pt-4">
              <span className="text-sm font-semibold text-[#0A0A0A]">Total</span>
              <span className="text-xl font-semibold tracking-tight text-[#8a6722]">{formatUGX(totalPrice)}</span>
            </div>
            <Link
              href="/checkout"
              className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-full bg-[#0A0A0A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#2a2520]"
            >
              Proceed to checkout
            </Link>
            <Link href="/" className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-full text-sm font-medium text-stone-600 transition-colors hover:bg-[#FAF7F2] hover:text-[#0A0A0A]">
              Continue shopping
            </Link>
            <p className="mt-4 text-center text-xs leading-5 text-stone-500">
              No online payment is taken yet. We&apos;ll call to confirm and arrange MoMo payment.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}