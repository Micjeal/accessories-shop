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
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS,
  type OrderStatusValue,
  type PaymentStatusValue,
} from "@/lib/order-status";
import { BulkOrdersTable } from "@/components/admin/bulk-orders-table";

export const metadata: Metadata = {
  title: "Admin Orders | Accessories Shop",
};

export const instant = false;

type AdminOrdersPageProps = {
  searchParams: Promise<{ status?: string; payment?: string; q?: string; from?: string; to?: string; customer?: string }>;
};

function isOrderStatus(value: string): value is OrderStatusValue {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

function isPaymentStatus(value: string): value is PaymentStatusValue {
  return (PAYMENT_STATUSES as readonly string[]).includes(value);
}

function parseDateParam(value: string | undefined): Date | null {
  if (!value) return null;
  // Date-only inputs (YYYY-MM-DD) should include the whole day.
  const date = new Date(value.length === 10 ? `${value}T23:59:59.999` : value);
  return Number.isNaN(date.getTime()) ? null : date;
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
  const rawPayment = typeof params.payment === "string" ? params.payment.trim() : "";
  const paymentFilter: PaymentStatusValue | "" = isPaymentStatus(rawPayment) ? rawPayment : "";
  const search = typeof params.q === "string" ? params.q.trim() : "";
  const from = parseDateParam(typeof params.from === "string" ? params.from : undefined);
  const to = parseDateParam(typeof params.to === "string" ? params.to : undefined);
  const customerId = typeof params.customer === "string" ? params.customer.trim() : "";

  const canUpdate = hasPermission(user, "order:update");

  const where = {
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(paymentFilter ? { paymentStatus: paymentFilter } : {}),
    ...(customerId ? { userId: customerId } : {}),
    ...(from || to
      ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
      : {}),
    ...(search
      ? {
          OR: [
            { orderNumber: { contains: search, mode: "insensitive" as const } },
            { customerName: { contains: search, mode: "insensitive" as const } },
            { phone: { contains: search } },
          ],
        }
      : {}),
  };

  const orders = await prisma.order.findMany({
    where,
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
            {statusFilter ? ` with status ${ORDER_STATUS_LABELS[statusFilter] ?? statusFilter}` : ""}
            {paymentFilter ? `, payment ${PAYMENT_STATUS_LABELS[paymentFilter] ?? paymentFilter}` : ""}
            {search ? ` matching "${search}"` : ""}.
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
        <label
          htmlFor="order-payment-filter"
          className="px-1 text-xs font-medium uppercase tracking-wider text-stone-500"
        >
          Payment
        </label>
        <select
          id="order-payment-filter"
          name="payment"
          defaultValue={paymentFilter}
          className="h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm text-[#0A0A0A] outline-none focus:border-stone-500 focus:ring-2 focus:ring-stone-900/10 sm:w-44"
        >
          <option value="">All payments</option>
          {PAYMENT_STATUSES.map((value) => (
            <option key={value} value={value}>
              {PAYMENT_STATUS_LABELS[value] ?? value}
            </option>
          ))}
        </select>
        <label
          htmlFor="order-search"
          className="px-1 text-xs font-medium uppercase tracking-wider text-stone-500"
        >
          Search
        </label>
        <input
          id="order-search"
          type="search"
          name="q"
          defaultValue={search}
          placeholder="Order #, name or phone"
          className="h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm text-[#0A0A0A] outline-none placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/10 sm:w-52"
        />
        <label
          htmlFor="order-from"
          className="px-1 text-xs font-medium uppercase tracking-wider text-stone-500"
        >
          From
        </label>
        <input
          id="order-from"
          type="date"
          name="from"
          defaultValue={typeof params.from === "string" ? params.from : ""}
          className="h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm text-[#0A0A0A] outline-none focus:border-stone-500 focus:ring-2 focus:ring-stone-900/10"
        />
        <label
          htmlFor="order-to"
          className="px-1 text-xs font-medium uppercase tracking-wider text-stone-500"
        >
          To
        </label>
        <input
          id="order-to"
          type="date"
          name="to"
          defaultValue={typeof params.to === "string" ? params.to : ""}
          className="h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm text-[#0A0A0A] outline-none focus:border-stone-500 focus:ring-2 focus:ring-stone-900/10"
        />
        {customerId ? <input type="hidden" name="customer" value={customerId} /> : null}
        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-[#0A0A0A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#2a2520]"
        >
          Filter
        </button>
        {statusFilter || paymentFilter || search || from || to || customerId ? (
          <Link
            href="/admin/orders"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-stone-300 bg-white px-4 text-sm font-medium text-stone-700 transition-colors hover:bg-[#FAF7F2]"
          >
            Clear
          </Link>
        ) : null}
        <a href="/api/admin/orders/export" className="inline-flex h-10 items-center justify-center rounded-lg border border-[#d8d0c2] bg-white px-4 text-sm font-medium text-stone-700 transition-colors hover:bg-[#FAF7F2]">Export CSV</a>
      </form>

      {orders.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center">
          <p className="text-base font-medium text-[#0A0A0A]">No orders found.</p>
          <p className="mt-1 text-sm text-stone-600">
            {statusFilter || paymentFilter || search || from || to || customerId
              ? "Try different filters."
              : "Orders will appear here as customers check out."}
          </p>
        </div>
      ) : (
        <div className="mt-6">
          <BulkOrdersTable
            canUpdate={canUpdate}
            orders={orders.map((o) => ({ ...o, createdAt: o.createdAt.toISOString() }))}
          />
        </div>
      )}
    </div>
  );
}

