import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { formatUGX } from "@/lib/format";
import { formatAdminDateTime } from "@/lib/admin";
import { ORDER_STATUS_LABELS } from "@/lib/order-status";
import { CustomerAdminActions } from "@/components/admin/customer-admin-actions";
import { CustomerNotes } from "@/components/admin/customer-notes";

export const instant = false;

export default async function AdminCustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const user = await getCurrentUser();
  const { id } = await params;
  if (!user) redirect(`/login?next=/admin/customers/${id}`);
  if (user.role.name === "CUSTOMER") return null;
  if (!hasPermission(user, "user:view")) return <AdminForbidden message="You need the user:view permission to view customers." />;

  const canUpdate = hasPermission(user, "user:update");

  const customer = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true, name: true, email: true, phone: true, isActive: true, createdAt: true, updatedAt: true, emailVerifiedAt: true,
      role: { select: { name: true } },
    },
  });

  if (!customer || customer.role.name !== "CUSTOMER") notFound();

  const [addresses, orders, totals, statusGroups, lastOrder] = await Promise.all([
    prisma.address.findMany({ where: { userId: id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], take: 10 }),
    prisma.order.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, createdAt: true, status: true, total: true, paymentStatus: true } }),
    prisma.order.aggregate({ where: { userId: id }, _sum: { total: true }, _count: { _all: true } }),
    prisma.order.groupBy({ by: ["status"], where: { userId: id }, _count: { _all: true } }),
    prisma.order.findFirst({ where: { userId: id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);

  const orderCount = totals._count._all;
  const avgOrderValue = orderCount > 0 ? Math.round((totals._sum.total ?? 0) / orderCount) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8a6722]">Admin / Customers</p>
          <h1 className="mt-2 font-serif text-4xl tracking-tight text-[#0A0A0A]">{customer.name}</h1>
          <p className="mt-2 text-sm text-stone-600">{customer.email}{customer.phone ? ` • ${customer.phone}` : ""}</p>
        </div>
        <Link href="/admin/customers" className="rounded-xl border border-[#ddd5c9] bg-white px-4 py-2 text-sm font-medium text-stone-700">Back to customers</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Status", customer.isActive ? "Active" : "Inactive"],
          ["Email verified", customer.emailVerifiedAt ? "Yes" : "No"],
          ["Orders", String(orderCount)],
          ["Avg order value", formatUGX(avgOrderValue)],
          ["Total spent", formatUGX(totals._sum.total ?? 0)],
          ["Last order", lastOrder ? formatAdminDateTime(lastOrder.createdAt) : "—"],
          ["Member since", formatAdminDateTime(customer.createdAt)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-[#e7e1d8] bg-white p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">{label}</p>
            <p className="mt-2 text-lg font-semibold text-[#0A0A0A]">{value}</p>
          </div>
        ))}
      </div>

      {statusGroups.length > 0 ? (
        <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-[#0A0A0A]">Orders by status</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {statusGroups.map((g) => (
              <span key={g.status} className="rounded-full border border-[#e7e1d8] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-stone-700">
                {ORDER_STATUS_LABELS[g.status] ?? g.status}: {g._count._all}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      <CustomerAdminActions customerId={customer.id} isActive={customer.isActive} emailVerified={Boolean(customer.emailVerifiedAt)} canUpdate={canUpdate} />

      <CustomerNotes customerId={customer.id} canUpdate={canUpdate} />

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-[#0A0A0A]">Addresses</h2>
        </div>
        <div className="mt-4 space-y-3">
          {addresses.length === 0 ? <p className="text-sm text-stone-500">No saved addresses.</p> : addresses.map((a) => (
            <div key={a.id} className="rounded-xl border border-[#ece7de] p-3 text-sm">
              <p className="font-medium text-[#0A0A0A]">{a.label || "Address"} {a.isDefault ? <span className="ml-2 text-xs text-[#8a6722]">(Default)</span> : null}</p>
              <p className="mt-1 text-stone-600">{[a.addressLine, a.area, a.city].filter(Boolean).join(", ")}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-[#0A0A0A]">Recent orders</h2>
          {orderCount > orders.length || orderCount > 0 ? (
            <Link href={`/admin/orders?customer=${customer.id}`} className="text-sm font-medium text-[#8a6722] underline decoration-[#dccb9a] underline-offset-4">View all orders</Link>
          ) : null}
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead><tr className="border-b border-[#ece7de] text-left text-xs uppercase tracking-[0.14em] text-stone-500"><th className="py-2 pr-4">Order</th><th className="py-2 pr-4">Date</th><th className="py-2 pr-4">Status</th><th className="py-2 pr-4">Payment</th><th className="py-2 pr-4">Total</th></tr></thead>
            <tbody>
              {orders.length === 0 ? <tr><td colSpan={5} className="py-4 text-stone-500">No orders yet.</td></tr> : orders.map((o) => (
                <tr key={o.id} className="border-b border-[#f1ece4]">
                  <td className="py-3 pr-4"><Link href={`/admin/orders/${o.id}`} className="font-medium text-[#8a6722] underline decoration-[#dccb9a] underline-offset-4">{o.id.slice(0, 8)}</Link></td>
                  <td className="py-3 pr-4 text-stone-600">{new Date(o.createdAt).toLocaleDateString()}</td>
                  <td className="py-3 pr-4 text-stone-700">{o.status}</td>
                  <td className="py-3 pr-4 text-stone-700">{o.paymentStatus}</td>
                  <td className="py-3 pr-4 font-medium text-[#0A0A0A]">{formatUGX(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
