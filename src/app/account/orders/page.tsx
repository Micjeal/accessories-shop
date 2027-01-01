import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatUGX } from "@/lib/format";
import { getStoreSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "My Orders | Accessories Shop",
};

export const instant = false;

const dateFormatter = new Intl.DateTimeFormat("en-UG", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Kampala",
});

const orderStatusStyles: Record<string, string> = {
  PENDING: "bg-[#F3EFE3] text-[#8B7332] ring-1 ring-[#e6dcc2]",
  CONFIRMED: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
  PROCESSING: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
  SHIPPED: "bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200",
  DELIVERED: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
  CANCELLED: "bg-red-50 text-red-700 ring-1 ring-red-200",
};

const paymentStatusStyles: Record<string, string> = {
  UNPAID: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  PAID: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
  FAILED: "bg-red-50 text-red-700 ring-1 ring-red-200",
  REFUNDED: "bg-stone-100 text-stone-700 ring-1 ring-stone-200",
};

export default async function AccountOrdersPage() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/account/orders");
  }

  const [orders, settings] = await Promise.all([
    prisma.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true,
        subtotal: true,
        discountCode: true,
        discountAmount: true,
        total: true,
        createdAt: true,
        items: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            productName: true,
            variantLabel: true,
            priceAtPurchase: true,
            quantity: true,
            lineTotal: true,
            product: { select: { imageUrl: true, slug: true } },
          },
        },
      },
    }),
    getStoreSettings().catch(() => null),
  ]);

  const whatsapp = settings?.whatsappNumber?.replace(/[^\d+]/g, "") || settings?.contactPhone?.replace(/[^\d+]/g, "") || "";
  const helpHref = whatsapp ? `https://wa.me/${whatsapp.replace(/^\+/, "")}` : (settings?.contactEmail ? `mailto:${settings.contactEmail}` : "/account/profile");

  return (
    <div>
      <header className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">My account</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A] sm:text-5xl">My orders</h1>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Orders placed while signed in as <span className="font-medium text-[#0D0C0A]">{user.email}</span>.
        </p>
      </header>

      {orders.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-[#D9D1C2] bg-white px-6 py-16 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">Orders</p>
          <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-3xl font-medium text-[#0D0C0A]">No orders yet</h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-stone-600">
            When you place an order while signed in, it will appear here with its status and items.
          </p>
          <Link href="/" className="mt-7 inline-flex h-12 items-center justify-center rounded-full bg-[#0D0C0A] px-7 text-sm font-medium text-white transition-colors hover:bg-[#2a2520]">
            Start shopping
          </Link>
        </div>
      ) : (
        <ul className="space-y-5">
          {orders.map((order) => (
            <li id={`order-${order.id}`} key={order.id} className="overflow-hidden rounded-[20px] border border-[#E8E2D5] bg-white shadow-sm scroll-mt-24">
              <div className="flex flex-col gap-4 border-b border-[#E8E2D5] px-5 py-5 sm:px-6 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-stone-500">Order</p>
                  <p className="mt-2 font-mono text-sm font-medium text-[#0D0C0A]">{order.orderNumber}</p>
                  <p className="mt-1.5 text-sm text-stone-500">{dateFormatter.format(order.createdAt)}</p>
                </div>
                <div className="flex flex-col gap-3 lg:items-end">
                  <div className="flex flex-wrap gap-2">
                    <span className={`inline-flex rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${orderStatusStyles[order.status] ?? "bg-stone-100 text-stone-700 ring-1 ring-stone-200"}`}>{order.status}</span>
                    <span className={`inline-flex rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${paymentStatusStyles[order.paymentStatus] ?? "bg-stone-100 text-stone-700 ring-1 ring-stone-200"}`}>{order.paymentStatus}</span>
                  </div>
                  <p className="font-[family-name:var(--font-cormorant)] text-2xl font-medium text-[#8B7332]">{formatUGX(order.total)}</p>
                </div>
              </div>

              <ul className="divide-y divide-[#EFEAE1] px-5 sm:px-6">
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-4 py-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#E8E2D5] bg-[#F8F4EC]">
                      {item.product?.imageUrl ? (
                        <img src={item.product.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">Item</div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[#0D0C0A]">{item.productName}</p>
                      <p className="mt-1 text-sm text-stone-500">
                        {item.variantLabel ?? "Standard"} <span className="mx-1.5 text-[#8B7332]">•</span> Qty {item.quantity} <span className="mx-1.5 text-[#8B7332]">•</span> {formatUGX(item.priceAtPurchase)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-medium text-[#0D0C0A]">{formatUGX(item.lineTotal)}</p>
                  </li>
                ))}
              </ul>

              {order.discountAmount > 0 ? (
                <div className="border-t border-[#EFEAE1] px-5 py-4 text-sm sm:px-6">
                  <div className="flex items-center justify-between gap-3 text-stone-600">
                    <span>Subtotal</span>
                    <span>{formatUGX(order.subtotal)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-3 text-emerald-700">
                    <span>Discount{order.discountCode ? ` (${order.discountCode})` : ""}</span>
                    <span>-{formatUGX(order.discountAmount)}</span>
                  </div>
                </div>
              ) : null}

              <div className="border-t border-[#EFEAE1] bg-[#FAF7F0] px-5 py-4 sm:px-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-sm text-stone-700">
                      {order.status === "PENDING" && order.paymentStatus === "UNPAID"
                        ? "We’ll call you to confirm and arrange MoMo payment."
                        : order.paymentStatus === "PAID"
                          ? "Payment received. We’ll update delivery progress here."
                          : "Payment and delivery status are shown above."}
                    </p>
                    <p className="mt-1 font-mono text-xs text-stone-500">ID: {order.id}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <details className="group">
                      <summary className="inline-flex h-10 cursor-pointer list-none items-center rounded-full border border-[#D9D1C2] bg-white px-4 text-sm font-medium text-stone-700 transition hover:border-[#8B7332]/40 [&::-webkit-details-marker]:hidden">View details</summary>
                      <div className="mt-3 rounded-xl border border-[#E8E2D5] bg-white p-4 text-sm text-stone-700 sm:min-w-[280px]">
                        <p><span className="text-stone-500">Order:</span> {order.orderNumber}</p>
                        <p className="mt-1"><span className="text-stone-500">Status:</span> {order.status} / {order.paymentStatus}</p>
                        <p className="mt-1"><span className="text-stone-500">Items:</span> {order.items.reduce((s, i) => s + i.quantity, 0)}</p>
                        <p className="mt-1"><span className="text-stone-500">Total:</span> {formatUGX(order.total)}</p>
                      </div>
                    </details>
                    <Link href={`/account/orders#order-${order.id}`} className="inline-flex h-10 items-center rounded-full border border-[#D9D1C2] bg-white px-4 text-sm font-medium text-stone-700 transition hover:border-[#8B7332]/40">Track order</Link>
                    <a href={helpHref} target={helpHref.startsWith("http") ? "_blank" : undefined} rel={helpHref.startsWith("http") ? "noreferrer" : undefined} className="inline-flex h-10 items-center rounded-full bg-[#0D0C0A] px-4 text-sm font-medium text-white transition hover:bg-[#2a2520]">Need help?</a>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
