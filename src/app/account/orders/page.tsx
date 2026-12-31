import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatUGX } from "@/lib/format";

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
  PENDING: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-sky-100 text-sky-800",
  PROCESSING: "bg-sky-100 text-sky-800",
  SHIPPED: "bg-indigo-100 text-indigo-800",
  DELIVERED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-100 text-red-700",
};

const paymentStatusStyles: Record<string, string> = {
  UNPAID: "bg-red-100 text-red-700",
  PAID: "bg-emerald-100 text-emerald-800",
  FAILED: "bg-red-100 text-red-700",
  REFUNDED: "bg-stone-100 text-stone-700",
};

export default async function AccountOrdersPage() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/account/orders");
  }

  // Always scope by the signed-in user's id. There is no id/query parameter
  // that can widen this query to another customer's orders.
  const orders = await prisma.order.findMany({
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
        },
      },
    },
  });

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">My account</p>
          <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A] sm:text-5xl">My orders</h1>
          <p className="mt-3 text-sm leading-6 text-stone-600">
            Orders placed while signed in as <span className="font-medium text-[#0A0A0A]">{user.email}</span>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/account/profile" className="inline-flex h-10 items-center rounded-full border border-[#d8d0c2] bg-white px-4 text-sm font-medium text-stone-700 hover:border-[#b9ad98]">Profile</Link>
          <Link href="/account/addresses" className="inline-flex h-10 items-center rounded-full border border-[#d8d0c2] bg-white px-4 text-sm font-medium text-stone-700 hover:border-[#b9ad98]">Addresses</Link>
          <Link href="/account/wishlist" className="inline-flex h-10 items-center rounded-full border border-[#d8d0c2] bg-white px-4 text-sm font-medium text-stone-700 hover:border-[#b9ad98]">Wishlist</Link>
        </div>
      </header>

      {orders.length === 0 ? (
        <div className="mt-10 rounded-[2rem] border border-dashed border-[#d8d0c2] bg-white px-6 py-16 text-center">
          <h2 className="font-serif text-2xl text-[#0A0A0A]">No orders yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-600">
            When you place an order while signed in, it will appear here with its status and items.
          </p>
          <Link href="/" className="mt-7 inline-flex h-12 items-center justify-center rounded-full bg-[#0A0A0A] px-7 text-sm font-semibold text-white transition-colors hover:bg-[#2a2520]">
            Start shopping
          </Link>
        </div>
      ) : (
        <ul className="mt-10 space-y-5">
          {orders.map((order) => (
            <li key={order.id} className="overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e7e1d8] bg-[#FAF7F2] px-5 py-4 sm:px-6">
                <div>
                  <p className="font-mono text-xs font-medium text-[#0A0A0A]">{order.orderNumber}</p>
                  <p className="mt-1 text-sm text-stone-500">{dateFormatter.format(order.createdAt)}</p>
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <div className="flex flex-wrap gap-2">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${orderStatusStyles[order.status] ?? "bg-stone-100 text-stone-700"}`}>{order.status}</span>
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${paymentStatusStyles[order.paymentStatus] ?? "bg-stone-100 text-stone-700"}`}>{order.paymentStatus}</span>
                  </div>
                  <p className="text-base font-semibold text-[#8a6722]">{formatUGX(order.total)}</p>
                </div>
              </div>

              <ul className="divide-y divide-[#efe9df] px-5 sm:px-6">
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-4 py-4 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-[#0A0A0A]">{item.productName}</p>
                      <p className="mt-0.5 text-xs text-stone-500">
                        {item.variantLabel ?? "Standard"} · {item.quantity} × {formatUGX(item.priceAtPurchase)}
                      </p>
                    </div>
                    <p className="shrink-0 font-medium text-[#0A0A0A]">{formatUGX(item.lineTotal)}</p>
                  </li>
                ))}
              </ul>

              {order.discountAmount > 0 ? (
                <div className="border-t border-[#efe9df] px-5 py-3 text-sm sm:px-6">
                  <div className="flex items-center justify-between gap-3 text-stone-600">
                    <span>Subtotal</span>
                    <span>{formatUGX(order.subtotal)}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-3 text-emerald-700">
                    <span>Discount{order.discountCode ? ` (${order.discountCode})` : ""}</span>
                    <span>-{formatUGX(order.discountAmount)}</span>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#efe9df] px-5 py-3 text-xs text-stone-500 sm:px-6">
                <span>{order.status === "PENDING" && order.paymentStatus === "UNPAID" ? "We'll call you to confirm and arrange MoMo payment." : "Payment and delivery status are shown above."}</span>
                <span className="font-mono">ID: {order.id}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}