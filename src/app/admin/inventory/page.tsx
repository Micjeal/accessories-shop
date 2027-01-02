import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { formatUGX } from "@/lib/format";

export const instant = false;
const DEFAULT_threshold = 5;

type LowStockRow = {
  id: string;
  color: string;
  size: string;
  sku: string | null;
  stock: number;
  price: number;
  threshold: number;
  productId: string;
  productName: string;
};

export default async function AdminInventoryPage() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/inventory");
  if (user.role.name === "CUSTOMER") return null;
  if (!hasPermission(user, "product:view")) return <AdminForbidden message="You need product:view permission to view inventory." />;

  const [lowStock, outOfStock, totalVariants] = await Promise.all([
    prisma.$queryRaw<LowStockRow[]>`
      SELECT v.id, v.color, v.size, v.sku, v.stock, v.price,
             COALESCE(v."lowStockThreshold", ${DEFAULT_threshold})::int AS threshold,
             p.id AS "productId", p.name AS "productName"
      FROM "ProductVariant" v
      JOIN "Product" p ON p.id = v."productId"
      WHERE v."isActive" = true AND p."isActive" = true
        AND v.stock > 0
        AND v.stock <= COALESCE(v."lowStockThreshold", ${DEFAULT_threshold})
      ORDER BY v.stock ASC, v."updatedAt" DESC
      LIMIT 200
    `,
    prisma.productVariant.count({ where: { isActive: true, stock: 0, product: { isActive: true } } }),
    prisma.productVariant.count({ where: { isActive: true } }),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8a6722]">Admin</p>
        <h1 className="mt-2 font-serif text-4xl tracking-tight text-[#0A0A0A]">Inventory</h1>
        <p className="mt-2 text-sm text-stone-600">Low-stock and out-of-stock variants (default threshold: {DEFAULT_threshold} units, per-variant overrides supported).</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e7e1d8] bg-white p-4 shadow-sm"><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Active variants</p><p className="mt-2 text-2xl font-semibold text-[#0A0A0A]">{totalVariants}</p></div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm"><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-800">Low stock</p><p className="mt-2 text-2xl font-semibold text-amber-900">{lowStock.length}</p></div>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm"><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-red-800">Out of stock</p><p className="mt-2 text-2xl font-semibold text-red-900">{outOfStock}</p></div>
      </div>

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-[#0A0A0A]">Low stock variants</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead><tr className="border-b border-[#ece7de] text-left text-xs uppercase tracking-[0.14em] text-stone-500"><th className="py-2 pr-4">Product</th><th className="py-2 pr-4">Variant</th><th className="py-2 pr-4">SKU</th><th className="py-2 pr-4">Stock</th><th className="py-2 pr-4">Threshold</th><th className="py-2 pr-4">Price</th></tr></thead>
            <tbody>
              {lowStock.length === 0 ? <tr><td colSpan={6} className="py-4 text-stone-500">No low-stock variants.</td></tr> : lowStock.map((v) => (
                <tr key={v.id} className="border-b border-[#f1ece4]">
                  <td className="py-3 pr-4"><Link href={`/admin/products/${v.productId}/edit`} className="font-medium text-[#8a6722] underline decoration-[#dccb9a] underline-offset-4">{v.productName}</Link></td>
                  <td className="py-3 pr-4 text-stone-700">{v.color} / {v.size}</td>
                  <td className="py-3 pr-4 text-stone-500">{v.sku || "-"}</td>
                  <td className="py-3 pr-4"><span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800">{v.stock}</span></td>
                  <td className="py-3 pr-4 text-stone-500">{v.threshold}</td>
                  <td className="py-3 pr-4 text-stone-700">{formatUGX(v.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
