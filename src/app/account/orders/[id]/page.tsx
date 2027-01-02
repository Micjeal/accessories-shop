import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatUGX } from "@/lib/format";
import { ReturnRequestForm } from "@/components/account/return-request-form";
import { PaymentProofForm } from "@/components/account/payment-proof-form";
import { getStoreSettings } from "@/lib/settings";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/order-status";
import { PrintButton } from "./print-button";

export const metadata: Metadata = {
  title: "Order Details | Accessories Shop",
};

export const instant = false;

const dateFormatter = new Intl.DateTimeFormat("en-UG", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Kampala",
});

export default async function AccountOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/account/orders/${id}`)}`);

  const [order, settings] = await Promise.all([
    prisma.order.findFirst({
      where: { id, userId: user.id },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
          include: { product: { select: { imageUrl: true } } },
        },
      },
    }),
    getStoreSettings().catch(() => null),
  ]);
  if (!order) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/account/orders" className="text-sm text-stone-500 transition hover:text-[#0D0C0A]">
        ← Back to my orders
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">Order</p>
          <h1 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A]">
            {order.orderNumber}
          </h1>
          <p className="mt-2 text-sm text-stone-600">{dateFormatter.format(order.createdAt)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="inline-flex rounded-full bg-[#F3EFE3] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8B7332] ring-1 ring-[#e6dcc2]">
              {ORDER_STATUS_LABELS[order.status] ?? order.status}
            </span>
            <span className="inline-flex rounded-full bg-stone-100 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-700 ring-1 ring-stone-200">
              {PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus}
            </span>
          </div>
        </div>
        <PrintButton />
      </header>

      {order.trackingNumber || order.courier ? (
        <section className="mt-6 rounded-[20px] border border-[#E8E2D5] bg-white p-5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Delivery</h2>
          <dl className="mt-3 space-y-1.5 text-sm">
            {order.courier ? <div className="flex gap-2"><dt className="text-stone-500">Courier:</dt><dd className="font-medium text-[#0D0C0A]">{order.courier}</dd></div> : null}
            {order.trackingNumber ? <div className="flex gap-2"><dt className="text-stone-500">Tracking:</dt><dd className="font-mono font-medium text-[#0D0C0A]">{order.trackingNumber}</dd></div> : null}
          </dl>
        </section>
      ) : null}

      <section className="mt-6 overflow-hidden rounded-[20px] border border-[#E8E2D5] bg-white">
        <h2 className="border-b border-[#E8E2D5] px-5 py-4 text-sm font-semibold text-[#0D0C0A] sm:px-6">
          Items ({order.items.length})
        </h2>
        <ul className="divide-y divide-[#EFEAE1] px-5 sm:px-6">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center gap-4 py-4">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#E8E2D5] bg-[#F8F4EC]">
                {item.product?.imageUrl ? (
                  <img src={item.product.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">Item</div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-[#0D0C0A]">{item.productName}</p>
                <p className="mt-1 text-sm text-stone-500">
                  {item.variantLabel ?? "Standard"} • Qty {item.quantity} • {formatUGX(item.priceAtPurchase)}
                </p>
              </div>
              <p className="shrink-0 text-sm font-medium text-[#0D0C0A]">{formatUGX(item.lineTotal)}</p>
            </li>
          ))}
        </ul>
        <div className="space-y-1.5 border-t border-[#E8E2D5] bg-[#FAF7F0] px-5 py-4 text-sm sm:px-6">
          <div className="flex justify-between text-stone-600"><span>Subtotal</span><span>{formatUGX(order.subtotal)}</span></div>
          {order.discountAmount > 0 ? (
            <div className="flex justify-between text-emerald-700">
              <span>Discount{order.discountCode ? ` (${order.discountCode})` : ""}</span>
              <span>-{formatUGX(order.discountAmount)}</span>
            </div>
          ) : null}
          <div className="flex justify-between text-stone-600"><span>Delivery{order.deliveryZone ? ` (${order.deliveryZone})` : ""}</span><span>{formatUGX(order.deliveryFee)}</span></div>
          <div className="flex justify-between border-t border-[#E8E2D5] pt-2 text-base font-semibold text-[#0D0C0A]"><span>Total</span><span>{formatUGX(order.total)}</span></div>
        </div>
      </section>

      <section className="mt-6 rounded-[20px] border border-[#E8E2D5] bg-white p-5 text-sm sm:p-6">
        <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Delivery address</h2>
        <p className="mt-2 whitespace-pre-line text-stone-700">{order.address}</p>
        <p className="mt-1 text-stone-600">{order.customerName} • {order.phone}</p>
        {order.note ? <p className="mt-3 rounded-xl bg-[#FAF7F0] p-3 text-stone-600">Note: {order.note}</p> : null}
      </section>

      <p className="mt-6 text-center text-xs text-stone-400">
        {settings?.storeName ?? "Accessories Shop"} — thank you for your order.
      </p>
    </div>
  );
}
