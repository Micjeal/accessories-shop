"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatUGX } from "@/lib/format";
import { readOrderSuccessSnapshot, type OrderSuccessSnapshot } from "@/lib/order-success";

export function OrderSuccessView({ orderId }: { orderId: string }) {
  // undefined = still reading sessionStorage, null = no snapshot for this order in this tab.
  const [snapshot, setSnapshot] = useState<OrderSuccessSnapshot | null | undefined>(undefined);

  useEffect(() => {
    setSnapshot(readOrderSuccessSnapshot(orderId));
  }, [orderId]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-7 w-7">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </div>
        <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Order received</p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A] sm:text-5xl">Thank you for your order</h1>
        <p className="mt-4 text-sm text-stone-600">
          Order reference:{" "}
          <span className="break-all font-mono text-xs font-medium text-[#0A0A0A] sm:text-sm">{orderId}</span>
        </p>
      </header>

      {snapshot === undefined ? (
        <div className="mt-10 rounded-[2rem] border border-[#e7e1d8] bg-white p-6 shadow-sm">
          <div className="h-5 w-40 animate-pulse rounded bg-[#efe9df]" />
          <div className="mt-4 h-4 w-full animate-pulse rounded bg-[#f6f2ea]" />
          <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-[#f6f2ea]" />
          <div className="mt-6 h-24 w-full animate-pulse rounded-xl bg-[#f6f2ea]" />
        </div>
      ) : snapshot === null ? (
        <div className="mt-10 rounded-[2rem] border border-[#e7e1d8] bg-white p-7 text-center shadow-[0_1px_2px_rgba(10,10,10,0.04)] sm:p-10">
          <h2 className="font-serif text-2xl text-[#0A0A0A]">Your order has been received</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-stone-600">
            For your privacy, full order details are only shown in the browser tab where the order was placed. Keep your order reference above — our shop will call you to confirm your order and arrange Mobile Money (MoMo) payment.
          </p>
          <p className="mt-4 text-sm font-medium text-[#0A0A0A]">Order status: PENDING · Payment status: UNPAID</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/" className="inline-flex h-12 items-center justify-center rounded-full bg-[#0A0A0A] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2a2520]">
              Continue shopping
            </Link>
            <Link href="/account/orders" className="inline-flex h-12 items-center justify-center rounded-full border border-[#d8d0c2] bg-white px-6 text-sm font-medium text-[#0A0A0A] transition-colors hover:border-[#0A0A0A]">
              View my orders
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-10 overflow-hidden rounded-[2rem] border border-[#e7e1d8] bg-white shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
          <div className="border-b border-[#e7e1d8] bg-[#FBF6E8] px-6 py-5">
            <p className="text-sm leading-7 text-stone-700">
              Your order is <span className="font-semibold text-[#0A0A0A]">PENDING</span> and payment is <span className="font-semibold text-[#0A0A0A]">UNPAID</span>. Our shop will call you to confirm your order and arrange Mobile Money (MoMo) payment. No payment has been taken online.
            </p>
          </div>

          <div className="px-6 py-6">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              {[
                ["Order ID", snapshot.orderId, true],
                ["Order number", snapshot.orderNumber ?? "—", false],
              ].map(([label, value, mono]) => (
                <div key={String(label)} className="rounded-2xl border border-[#ece6db] bg-[#FAF7F2] p-4">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">{label}</dt>
                  <dd className={`mt-1.5 break-all text-sm font-medium text-[#0A0A0A] ${mono ? "font-mono text-xs" : "font-mono text-xs"}`}>{value as string}</dd>
                </div>
              ))}
              <div className="rounded-2xl border border-[#ece6db] bg-[#FAF7F2] p-4">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Order status</dt>
                <dd className="mt-2"><span className="inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-800">PENDING</span></dd>
              </div>
              <div className="rounded-2xl border border-[#ece6db] bg-[#FAF7F2] p-4">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Payment status</dt>
                <dd className="mt-2"><span className="inline-flex rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-red-700">UNPAID</span></dd>
              </div>
            </dl>

            <h2 className="mt-8 text-[11px] font-semibold uppercase tracking-[0.22em] text-stone-500">Items</h2>
            <ul className="mt-3 divide-y divide-[#efe9df] border-y border-[#efe9df]">
              {snapshot.items.map((item, index) => (
                <li key={`${item.productName}-${item.variantLabel}-${index}`} className="flex items-start justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0A0A0A]">{item.productName}</p>
                    <p className="mt-0.5 text-xs text-stone-500">{item.variantLabel} · {item.quantity} × {formatUGX(item.unitPrice)}</p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-[#0A0A0A]">{formatUGX(item.lineTotal)}</p>
                </li>
              ))}
            </ul>

            <div className="mt-5 space-y-2 border-t border-[#efe9df] pt-4">
              {typeof snapshot.subtotal === "number" ? (
                <div className="flex items-baseline justify-between gap-3 text-sm text-stone-600">
                  <span>Subtotal</span>
                  <span>{formatUGX(snapshot.subtotal)}</span>
                </div>
              ) : null}
              {snapshot.discountAmount && snapshot.discountAmount > 0 ? (
                <div className="flex items-baseline justify-between gap-3 text-sm text-emerald-700">
                  <span>Discount{snapshot.discountCode ? ` (${snapshot.discountCode})` : ""}</span>
                  <span>-{formatUGX(snapshot.discountAmount)}</span>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-serif text-xl text-[#0A0A0A]">Total</span>
                <span className="text-2xl font-semibold tracking-tight text-[#8a6722]">{formatUGX(snapshot.total)}</span>
              </div>
            </div>
            <p className="mt-1 text-right text-xs text-stone-500">Payment due on confirmation via MoMo</p>
          </div>

          <div className="flex flex-wrap justify-center gap-3 border-t border-[#e7e1d8] bg-[#FAF7F2] px-6 py-6">
            <Link href="/" className="inline-flex h-12 items-center justify-center rounded-full bg-[#0A0A0A] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2a2520]">
              Continue shopping
            </Link>
            <Link href="/account/orders" className="inline-flex h-12 items-center justify-center rounded-full border border-[#d8d0c2] bg-white px-6 text-sm font-medium text-[#0A0A0A] transition-colors hover:border-[#0A0A0A]">
              View my orders
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}