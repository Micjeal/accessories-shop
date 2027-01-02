import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatUGX } from "@/lib/format";
import { OrderNotes } from "@/components/admin/order-notes";
import { formatAdminDateTime, shortOrderId } from "@/lib/admin";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { OrderControls } from "@/components/admin/order-controls";
import { PaymentVerifyActions } from "@/components/admin/payment-verify-actions";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_STYLES,
} from "@/lib/order-status";

export const metadata: Metadata = {
  title: "Order Details | Admin | Accessories Shop",
};

export const instant = false;

type AdminOrderDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function AdminOrderDetailPage({ params }: AdminOrderDetailPageProps) {
  await connection();
  const { id } = await params;

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/admin/orders/${id}`)}`);
  }
  if (user.role.name === "CUSTOMER") {
    return null;
  }
  if (!hasPermission(user, "order:view")) {
    return (
      <AdminForbidden message="You need the order:view permission to view this order." />
    );
  }

  const order = await prisma.order.findUnique({
    where: { id },
    select: {
      id: true,
      orderNumber: true,
      customerName: true,
      phone: true,
      address: true,
      note: true,
      subtotal: true,
      shippingFee: true,
      discountCode: true,
      discountAmount: true,
      total: true,
      status: true,
      paymentStatus: true,
      paymentMethod: true,
      transactionId: true,
      trackingNumber: true,
      courier: true,
      deliveryNote: true,
      cancelReason: true,
      refundAmount: true,
      refundedAt: true,
      deliveryFee: true,
      deliveryZone: true,
      createdAt: true,
      updatedAt: true,
      user: { select: { id: true, name: true, email: true } },
      items: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          productName: true,
          variantLabel: true,
          priceAtPurchase: true,
          quantity: true,
          lineTotal: true,
          product: { select: { slug: true } },
        },
      },
      statusHistory: {
        orderBy: { createdAt: "asc" },
        select: { id: true, fromStatus: true, toStatus: true, note: true, createdAt: true, changedBy: { select: { name: true, email: true } } },
      },
    },
  });

  if (!order) {
    notFound();
  }

  const canUpdate = hasPermission(user, "order:update");
  const canDelete = hasPermission(user, "order:delete");

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/admin/orders"
            className="text-xs font-medium text-stone-500 transition-colors hover:text-[#0A0A0A]"
          >
            ← Back to orders
          </Link>
          <div className="mt-4 flex items-center gap-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#8a6722]">
              Order details
            </p>
            <Link href={`/admin/orders/${order.id}/print`} className="inline-flex h-8 items-center rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-[#FAF7F2]">Print invoice</Link>
          </div>
          <h1 className="mt-2 flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">
            <span>Order #{shortOrderId(order.id)}</span>
            <span
              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                ORDER_STATUS_STYLES[order.status] ?? "bg-stone-100 text-stone-700"
              }`}
            >
              {ORDER_STATUS_LABELS[order.status] ?? order.status}
            </span>
            <span
              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                PAYMENT_STATUS_STYLES[order.paymentStatus] ?? "bg-stone-100 text-stone-700"
              }`}
            >
              {PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus}
            </span>
          </h1>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-stone-500">
            <div className="flex gap-1.5">
              <dt>Order number:</dt>
              <dd className="font-mono text-stone-700">{order.orderNumber}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Full ID:</dt>
              <dd className="font-mono text-stone-700">{order.id}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Placed:</dt>
              <dd className="text-stone-700">{formatAdminDateTime(order.createdAt)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm sm:p-6 lg:col-span-2">
          <h2 className="text-base font-semibold tracking-tight text-[#0A0A0A]">
            Customer &amp; delivery
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Customer
              </dt>
              <dd className="mt-0.5 font-medium text-[#0A0A0A]">{order.customerName}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Phone
              </dt>
              <dd className="mt-0.5 text-[#0A0A0A]">{order.phone}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Delivery address
              </dt>
              <dd className="mt-0.5 whitespace-pre-line text-[#0A0A0A]">{order.address}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Note
              </dt>
              <dd className="mt-0.5 whitespace-pre-line text-stone-700">
                {order.note ? order.note : <span className="text-stone-400">No note</span>}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Account
              </dt>
              <dd className="mt-0.5 text-stone-700">
                {order.user ? (
                  <span>
                    {order.user.name}{" "}
                    <span className="text-stone-500">({order.user.email})</span>
                  </span>
                ) : (
                  <span className="text-stone-500">Guest checkout</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">
                Last updated
              </dt>
              <dd className="mt-0.5 text-stone-700">{formatAdminDateTime(order.updatedAt)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-stone-500">Payment</dt>
              <dd className="mt-0.5 text-stone-700">
                <p>Method: <span className="font-medium text-[#0A0A0A]">{order.paymentMethod ?? "Not specified"}</span></p>
                <p className="mt-1">Transaction ID: <span className="font-mono text-[#0A0A0A]">{order.transactionId ?? "�"}</span></p>
                <p className="mt-1">Delivery: <span className="font-medium text-[#0A0A0A]">{order.deliveryZone ?? "Standard"}</span> ({formatUGX(order.deliveryFee)})</p>
                {order.trackingNumber ? <p className="mt-1">Tracking: <span className="font-mono text-[#0A0A0A]">{order.trackingNumber}</span>{order.courier ? ` (${order.courier})` : ""}</p> : null}
                {order.deliveryNote ? <p className="mt-1">Delivery note: <span className="text-stone-700">{order.deliveryNote}</span></p> : null}
                {order.cancelReason ? <p className="mt-1">Cancel reason: <span className="text-red-700">{order.cancelReason}</span></p> : null}
                {order.refundAmount !== null && order.refundAmount !== undefined ? (
                  <p className="mt-1">Refund: <span className="font-medium text-red-700">{formatUGX(order.refundAmount)}</span>{order.refundedAt ? ` on ${formatAdminDateTime(order.refundedAt)}` : ""}</p>
                ) : null}
              </dd>
            </div>
          </dl>
          {canUpdate ? <div className="mt-5 border-t border-[#efe9df] pt-4"><p className="mb-2 text-xs font-medium uppercase tracking-wider text-stone-500">Verify payment</p><PaymentVerifyActions orderId={order.id} current={order.paymentStatus} /></div> : null}
        </section>

        <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm sm:p-6 lg:col-span-3">
          <h2 className="text-base font-semibold tracking-tight text-[#0A0A0A]">
            Items ({order.items.length})
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Prices below are the prices at the time of purchase.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-[#e7e1d8] text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="pb-2 pr-3 font-medium">Product</th>
                  <th className="pb-2 pr-3 text-right font-medium">Price at purchase</th>
                  <th className="pb-2 pr-3 text-right font-medium">Qty</th>
                  <th className="pb-2 text-right font-medium">Line total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efe9df]">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-[#0A0A0A]">{item.productName}</p>
                      {item.variantLabel ? (
                        <p className="mt-0.5 text-xs text-stone-500">{item.variantLabel}</p>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 text-right text-stone-700">
                      {formatUGX(item.priceAtPurchase)}
                    </td>
                    <td className="py-3 pr-3 text-right text-stone-700">{item.quantity}</td>
                    <td className="whitespace-nowrap py-3 text-right font-medium text-[#0A0A0A]">
                      {formatUGX(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="mt-5 space-y-2 border-t border-[#e7e1d8] pt-4 text-sm">
            <div className="flex justify-between text-stone-600">
              <dt>Subtotal</dt>
              <dd>{formatUGX(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between text-stone-600">
              <dt>Discount{order.discountCode ? ` (${order.discountCode})` : ""}</dt>
              <dd className={order.discountAmount > 0 ? "text-emerald-700" : ""}>
                {order.discountAmount > 0 ? `-${formatUGX(order.discountAmount)}` : formatUGX(0)}
              </dd>
            </div>
            <div className="flex justify-between text-stone-600">
              <dt>Shipping fee</dt>
              <dd>{formatUGX(order.shippingFee)}</dd>
            </div>
            <div className="flex justify-between border-t border-[#e7e1d8] pt-2 text-base font-semibold text-[#0A0A0A]">
              <dt>Total</dt>
              <dd>{formatUGX(order.total)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <div className="mt-6">
        <OrderControls
          orderId={order.id}
          status={order.status}
          paymentStatus={order.paymentStatus}
          canUpdate={canUpdate}
          canDelete={canDelete}
          trackingNumber={order.trackingNumber}
          courier={order.courier}
          deliveryNote={order.deliveryNote}
          cancelReason={order.cancelReason}
          refundAmount={order.refundAmount}
          total={order.total}
        />
      </div>

      <div className="mt-6">
        <OrderNotes orderId={order.id} />
      </div>

      <section className="mt-6 rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-[#0A0A0A]">Order timeline</h2>
        <p className="mt-1 text-xs text-stone-500">Status history for this order.</p>
        {order.statusHistory.length === 0 ? (
          <p className="mt-4 text-sm text-stone-500">No history recorded yet.</p>
        ) : (
          <ol className="mt-4 space-y-3">
            {order.statusHistory.map((h) => (
              <li key={h.id} className="flex gap-3 text-sm">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#C9A24B]" />
                <div>
                  <p className="font-medium text-[#0A0A0A]">
                    {h.fromStatus ? `${h.fromStatus} ? ${h.toStatus}` : h.toStatus}
                    {h.note ? <span className="ml-2 font-normal text-stone-500">� {h.note}</span> : null}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {formatAdminDateTime(h.createdAt)}
                    {h.changedBy ? ` � ${h.changedBy.name || h.changedBy.email}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
