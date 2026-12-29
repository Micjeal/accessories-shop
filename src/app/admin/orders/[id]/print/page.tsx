import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getStoreSettings } from "@/lib/settings";
import { formatUGX } from "@/lib/format";
import { formatAdminDateTime, shortOrderId } from "@/lib/admin";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Invoice | Admin | Accessories Shop" };
export const instant = false;

export default async function OrderPrintPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/admin/orders/${id}/print`)}`);
  if (user.role.name === "CUSTOMER") return null;
  if (!hasPermission(user, "order:view")) return <AdminForbidden message="You need order:view permission to view this invoice." />;

  const [order, settings] = await Promise.all([
    prisma.order.findUnique({ where: { id }, include: { items: { orderBy: { createdAt: "asc" } } } }),
    getStoreSettings(),
  ]);
  if (!order) notFound();

  return (
    <main className="mx-auto max-w-4xl bg-white p-6 text-[#0A0A0A] print:p-0 sm:p-10">
      <div className="flex items-start justify-between gap-4 border-b border-stone-300 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-stone-500">Invoice</p>
          <h1 className="mt-2 font-serif text-3xl tracking-tight">{settings.storeName}</h1>
          <div className="mt-2 space-y-1 text-sm text-stone-600">
            {settings.contactPhone ? <p>{settings.contactPhone}</p> : null}
            {settings.whatsappNumber ? <p>WhatsApp: {settings.whatsappNumber}</p> : null}
            {settings.contactEmail ? <p>{settings.contactEmail}</p> : null}
            {settings.address ? <p>{settings.address}</p> : null}
          </div>
        </div>
        <div className="text-right text-sm">
          <p className="font-semibold">Order #{shortOrderId(order.id)}</p>
          <p className="mt-1 font-mono text-xs text-stone-500">{order.orderNumber}</p>
          <p className="mt-2 text-stone-600">Placed: {formatAdminDateTime(order.createdAt)}</p>
          <p className="mt-1 text-stone-600">Status: {order.status}</p>
          <p className="mt-1 text-stone-600">Payment: {order.paymentStatus}</p>
          <div className="mt-4 print:hidden"><PrintButton /></div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <section>
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Bill to / Deliver to</h2>
          <p className="mt-2 font-medium">{order.customerName}</p>
          <p className="mt-1 text-sm text-stone-700">{order.phone}</p>
          <p className="mt-1 whitespace-pre-line text-sm text-stone-700">{order.address}</p>
          {order.deliveryZone ? <p className="mt-2 text-sm text-stone-600">Delivery zone: {order.deliveryZone}</p> : null}
        </section>
        <section>
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Payment</h2>
          <p className="mt-2 text-sm text-stone-700">Method: <span className="font-medium text-[#0A0A0A]">{order.paymentMethod ?? "Not specified"}</span></p>
          <p className="mt-1 text-sm text-stone-700">Transaction ID: <span className="font-mono">{order.transactionId ?? "�"}</span></p>
          <p className="mt-1 text-sm text-stone-700">Payment status: <span className="font-medium">{order.paymentStatus}</span></p>
        </section>
      </div>

      <table className="mt-8 w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-stone-300 text-left text-xs uppercase tracking-wider text-stone-500">
            <th className="py-2 pr-3">Item</th>
            <th className="py-2 pr-3 text-right">Price</th>
            <th className="py-2 pr-3 text-right">Qty</th>
            <th className="py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id} className="border-b border-stone-200">
              <td className="py-3 pr-3"><p className="font-medium">{item.productName}</p>{item.variantLabel ? <p className="text-xs text-stone-500">{item.variantLabel}</p> : null}</td>
              <td className="py-3 pr-3 text-right">{formatUGX(item.priceAtPurchase)}</td>
              <td className="py-3 pr-3 text-right">{item.quantity}</td>
              <td className="py-3 text-right font-medium">{formatUGX(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 ml-auto max-w-xs space-y-2 text-sm">
        <div className="flex justify-between"><span className="text-stone-600">Subtotal</span><span>{formatUGX(order.subtotal)}</span></div>
        <div className="flex justify-between"><span className="text-stone-600">Discount{order.discountCode ? ` (${order.discountCode})` : ""}</span><span>{order.discountAmount > 0 ? `-${formatUGX(order.discountAmount)}` : formatUGX(0)}</span></div>
        <div className="flex justify-between"><span className="text-stone-600">Delivery</span><span>{formatUGX(order.deliveryFee)}</span></div>
        <div className="flex justify-between border-t border-stone-300 pt-2 text-base font-semibold"><span>Total</span><span>{formatUGX(order.total)}</span></div>
      </div>

      {order.note ? <div className="mt-8 rounded-lg border border-stone-200 p-4 text-sm"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Note</p><p className="mt-2 text-stone-700 whitespace-pre-line">{order.note}</p></div> : null}
      <p className="mt-10 border-t border-stone-200 pt-4 text-xs text-stone-500">Thank you for shopping with {settings.storeName}.</p>
    </main>
  );
}
