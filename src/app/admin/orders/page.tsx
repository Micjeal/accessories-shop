import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatUGX } from "@/lib/format";
import { formatAdminDateTime, shortOrderId } from "@/lib/admin";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_STYLES,
  type OrderStatusValue,
} from "@/lib/order-status";

export const metadata: Metadata = {
  title: "Admin Orders | Accessories Shop",
};

export const instant = false;

type AdminOrdersPageProps = {
  searchParams: Promise<{ status?: string }>;
};

function isOrderStatus(value: string): value is OrderStatusValue {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export default async function AdminOrdersPage({ searchParams }: AdminOrdersPageProps) {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/admin/orders");
  }
  if (user.role.name === "CUSTOMER") {
    return null;
  }
  if (!hasPermission(user, "order:view")) {
    return <AdminForbidden message="You need the order:view permission to view orders." />;
  }

  const params = await searchParams;
  const rawStatus = typeof params.status === "string" ? params.status.trim() : "";
  const statusFilter: OrderStatusValue | "" = isOrderStatus(rawStatus) ? rawStatus : "";

  const orders = await prisma.order.findMany({
    where: statusFilter ? { status: statusFilter } : {},
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      orderNumber: true,
      customerName: true,
      phone: true,
      total: true,
      status: true,
      paymentStatus: true,
      createdAt: true,
    },
  });

  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#8a6722]">
            Sales
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">
            Orders
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            {orders.length} {orders.length === 1 ? "order" : "orders"}
            {statusFilter ? ` with status ${ORDER_STATUS_LABELS[statusFilter] ?? statusFilter}` : ""}.
          </p>
        </div>
      </header>

      <form
        method="GET"
        action="/admin/orders"
        className="mt-5 flex flex-wrap items-center gap-2 rounded-2xl border border-[#e7e1d8] bg-white p-3 shadow-sm"
      >
        <label
          htmlFor="order-status-filter"
          className="px-1 text-xs font-medium uppercase tracking-wider text-stone-500"
        >
          Status
        </label>
        <select
          id="order-status-filter"
          name="status"
          defaultValue={statusFilter}
          className="h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm text-[#0A0A0A] outline-none focus:border-stone-500 focus:ring-2 focus:ring-stone-900/10 sm:w-52"
        >
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((value) => (
            <option key={value} value={value}>
              {ORDER_STATUS_LABELS[value] ?? value}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-[#0A0A0A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#2a2520]"
        >
          Filter
        </button>
        {statusFilter ? (
          <Link
            href="/admin/orders"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-stone-300 bg-white px-4 text-sm font-medium text-stone-700 transition-colors hover:bg-[#FAF7F2]"
          >
            Clear
          </Link>
        ) : null}
      </form>

      {orders.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center">
          <p className="text-base font-medium text-[#0A0A0A]">No orders found.</p>
          <p className="mt-1 text-sm text-stone-600">
            {statusFilter
              ? "Try a different status filter."
              : "Orders will appear here as customers check out."}
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#e7e1d8] text-sm">
              <thead className="bg-[#FAF7F2] text-left text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Payment</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efe9df]">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    data-order-id={order.id}
                    className="hover:bg-[#FAF7F2]"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        title={order.id}
                        className="font-mono text-xs font-semibold text-[#8a6722] hover:underline"
                      >
                        #{shortOrderId(order.id)}
                      </Link>
                      <p className="mt-0.5 font-mono text-[11px] text-stone-400">
                        {order.orderNumber}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#0A0A0A]">
                      {order.customerName}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-stone-600">
                      {order.phone}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-[#0A0A0A]">
                      {formatUGX(order.total)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          ORDER_STATUS_STYLES[order.status] ?? "bg-stone-100 text-stone-700"
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.status] ?? order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          PAYMENT_STATUS_STYLES[order.paymentStatus] ??
                          "bg-stone-100 text-stone-700"
                        }`}
                      >
                        {PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-500">
                      {formatAdminDateTime(order.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

