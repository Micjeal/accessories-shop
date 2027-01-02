import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { formatUGX } from "@/lib/format";

export const instant = false;

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/reports");
  if (user.role.name === "CUSTOMER") return null;
  if (!hasPermission(user, "analytics:view")) return <AdminForbidden message="You need analytics:view permission." />;

  const sp = await searchParams;
  const days = sp.range === "7" ? 7 : sp.range === "90" ? 90 : 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [ordersCount, revenue, customersTotal, topProducts, recentPaid] = await Promise.all([
    prisma.order.count({ where: { createdAt: { gte: since } } }),
    prisma.order.aggregate({ where: { createdAt: { gte: since }, paymentStatus: "PAID" }, _sum: { total: true } }),
    prisma.user.count({ where: { role: { name: "CUSTOMER" } } }),
    prisma.orderItem.groupBy({ by: ["productId"], where: { order: { createdAt: { gte: since }, paymentStatus: "PAID" } }, _sum: { quantity: true, lineTotal: true }, orderBy: { _sum: { quantity: "desc" } }, take: 10 }),
    prisma.order.findMany({ where: { paymentStatus: "PAID", createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, orderNumber: true, total: true, createdAt: true, customerName: true } }),
  ]);

  const productIds = topProducts.map((p) => p.productId).filter(Boolean) as string[];
  const products = productIds.length ? await prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true } }) : [];
  const nameById = new Map(products.map((p) => [p.id, p.name]));

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8a6722]">Admin</p>
        <h1 className="mt-2 font-serif text-4xl tracking-tight text-[#0A0A0A]">Reports</h1>
        <p className="mt-2 text-sm text-stone-600">Sales, product, and customer summary (last {days} days).</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="/admin/reports?range=7" className={`rounded-xl border px-4 py-2 text-sm font-medium ${days===7?"border-[#0A0A0A] bg-[#0A0A0A] text-white":"border-[#ddd5c9] bg-white text-stone-700"}`}>7 days</a>
          <a href="/admin/reports?range=30" className={`rounded-xl border px-4 py-2 text-sm font-medium ${days===30?"border-[#0A0A0A] bg-[#0A0A0A] text-white":"border-[#ddd5c9] bg-white text-stone-700"}`}>30 days</a>
          <a href="/admin/reports?range=90" className={`rounded-xl border px-4 py-2 text-sm font-medium ${days===90?"border-[#0A0A0A] bg-[#0A0A0A] text-white":"border-[#ddd5c9] bg-white text-stone-700"}`}>90 days</a>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href="/api/admin/orders/export" className="rounded-xl border border-[#ddd5c9] bg-white px-4 py-2 text-sm font-medium text-stone-700">Export orders CSV</a>
          <a href="/api/admin/products/export" className="rounded-xl border border-[#ddd5c9] bg-white px-4 py-2 text-sm font-medium text-stone-700">Export products CSV</a>
          <a href="/api/admin/customers/export" className="rounded-xl border border-[#ddd5c9] bg-white px-4 py-2 text-sm font-medium text-stone-700">Export customers CSV</a>
          <a href="/api/admin/subscribers/export" className="rounded-xl border border-[#ddd5c9] bg-white px-4 py-2 text-sm font-medium text-stone-700">Export subscribers CSV</a>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e7e1d8] bg-white p-4 shadow-sm"><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Orders ({days}d)</p><p className="mt-2 text-2xl font-semibold text-[#0A0A0A]">{ordersCount}</p></div>
        <div className="rounded-2xl border border-[#e7e1d8] bg-white p-4 shadow-sm"><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Revenue paid ({days}d)</p><p className="mt-2 text-2xl font-semibold text-[#0A0A0A]">{formatUGX(revenue._sum.total ?? 0)}</p></div>
        <div className="rounded-2xl border border-[#e7e1d8] bg-white p-4 shadow-sm"><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Customers (total)</p><p className="mt-2 text-2xl font-semibold text-[#0A0A0A]">{customersTotal}</p></div>
      </div>

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-[#0A0A0A]">Top products (by quantity)</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead><tr className="border-b border-[#ece7de] text-left text-xs uppercase tracking-[0.14em] text-stone-500"><th className="py-2 pr-4">Product</th><th className="py-2 pr-4">Qty</th><th className="py-2 pr-4">Sales</th></tr></thead>
            <tbody>
              {topProducts.length === 0 ? <tr><td colSpan={3} className="py-4 text-stone-500">No sales data yet.</td></tr> : topProducts.map((p) => (
                <tr key={p.productId || Math.random()} className="border-b border-[#f1ece4]"><td className="py-3 pr-4 text-[#0A0A0A]">{(p.productId && nameById.get(p.productId)) || p.productId || "Unknown"}</td><td className="py-3 pr-4">{p._sum.quantity ?? 0}</td><td className="py-3 pr-4">{formatUGX(p._sum.lineTotal ?? 0)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-[#0A0A0A]">Recent paid orders</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead><tr className="border-b border-[#ece7de] text-left text-xs uppercase tracking-[0.14em] text-stone-500"><th className="py-2 pr-4">Order</th><th className="py-2 pr-4">Customer</th><th className="py-2 pr-4">Date</th><th className="py-2 pr-4">Total</th></tr></thead>
            <tbody>
              {recentPaid.length === 0 ? <tr><td colSpan={4} className="py-4 text-stone-500">No paid orders yet.</td></tr> : recentPaid.map((o) => (
                <tr key={o.id} className="border-b border-[#f1ece4]"><td className="py-3 pr-4 text-[#0A0A0A]">{o.orderNumber}</td><td className="py-3 pr-4 text-stone-700">{o.customerName}</td><td className="py-3 pr-4 text-stone-600">{new Date(o.createdAt).toLocaleDateString()}</td><td className="py-3 pr-4">{formatUGX(o.total)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
