import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatUGX } from "@/lib/format";
import { ProductImage } from "@/components/product-image";
import { AdminForbidden } from "@/components/admin/admin-forbidden";

export const metadata: Metadata = {
  title: "Admin Products | Accessories Shop",
};

export const instant = false;

type AdminProductsPageProps = {
  searchParams: Promise<{ q?: string; category?: string; deleted?: string; page?: string }>;
};

export default async function AdminProductsPage({ searchParams }: AdminProductsPageProps) {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/admin/products");
  }
  if (user.role.name === "CUSTOMER") {
    return null;
  }
  if (!hasPermission(user, "product:view")) {
    return <AdminForbidden message="You need the product:view permission to view products." />;
  }

  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.trim() : "";
  const categoryFilter = typeof params.category === "string" ? params.category.trim() : "";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const pageSize = 50;
  const deletedNotice =
    params.deleted === "soft"
      ? "Product had order history, so it was deactivated (soft-deleted) and hidden from the shop."
      : params.deleted === "hard"
        ? "Product had no order history and was permanently deleted."
        : null;

  const canCreate = hasPermission(user, "product:create");
  const canUpdate = hasPermission(user, "product:update");

  const where = {
    ...(search ? { name: { contains: search, mode: "insensitive" as const } } : {}),
    ...(categoryFilter ? { categoryId: categoryFilter } : {}),
  };

  const [categories, totalCount, products] = await Promise.all([
    prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        imageUrl: true,
        isActive: true,
        category: { select: { id: true, name: true } },
        variants: { select: { stock: true } },
      },
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#8a6722]">
            Catalogue
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">
            Products
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Showing {(totalCount === 0 ? 0 : (page - 1) * pageSize + 1)}-{Math.min(page * pageSize, totalCount)} of {totalCount} products.
          </p>
        </div>
        {canCreate ? (
          <Link
            href="/admin/products/new"
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#0A0A0A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#2a2520]"
          >
            + New product
          </Link>
        ) : null}
      </header>

      {deletedNotice ? (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {deletedNotice}
        </div>
      ) : null}

      <form
        method="GET"
        action="/admin/products"
        className="mt-5 flex flex-col gap-2 rounded-2xl border border-[#e7e1d8] bg-white p-3 shadow-sm sm:flex-row sm:items-center"
      >
        <label className="sr-only" htmlFor="product-search">
          Search products by name
        </label>
        <input
          id="product-search"
          type="search"
          name="q"
          defaultValue={search}
          placeholder="Search products by name"
          className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-[#0A0A0A] outline-none placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-900/10 sm:flex-1"
        />
        <label className="sr-only" htmlFor="product-category-filter">
          Filter by category
        </label>
        <select
          id="product-category-filter"
          name="category"
          defaultValue={categoryFilter}
          className="h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm text-[#0A0A0A] outline-none focus:border-stone-500 focus:ring-2 focus:ring-stone-900/10 sm:w-52"
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-[#0A0A0A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#2a2520]"
        >
          Filter
        </button>
        {search || categoryFilter ? (
          <Link
            href="/admin/products"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-stone-300 bg-white px-4 text-sm font-medium text-stone-700 transition-colors hover:bg-[#FAF7F2]"
          >
            Clear
          </Link>
        ) : null}
      </form>

      {products.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center">
          <p className="text-base font-medium text-[#0A0A0A]">No products found.</p>
          <p className="mt-1 text-sm text-stone-600">
            {search || categoryFilter
              ? "Try a different search or category filter."
              : "Create your first product to get started."}
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#e7e1d8] text-sm">
              <thead className="bg-[#FAF7F2] text-left text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Image</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 text-right font-medium">Price</th>
                  <th className="px-4 py-3 text-right font-medium">Total stock</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efe9df]">
                {products.map((product) => {
                  const totalStock = product.variants.reduce(
                    (sum, variant) => sum + variant.stock,
                    0,
                  );
                  return (
                    <tr
                      key={product.id}
                      data-product-id={product.id}
                      className="hover:bg-[#FAF7F2]"
                    >
                      <td className="px-4 py-3">
                        <ProductImage
                          imageUrl={product.imageUrl}
                          name={product.name}
                          categoryName={product.category.name}
                          className="h-11 w-11 rounded-lg border border-[#e7e1d8]"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#0A0A0A]">{product.name}</p>
                        <p className="mt-0.5 font-mono text-xs text-stone-500">
                          {product.slug}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-stone-600">{product.category.name}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-[#0A0A0A]">
                        {formatUGX(product.price)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                          totalStock === 0
                            ? "text-red-600"
                            : totalStock <= 3
                              ? "text-[#8a6722]"
                              : "text-[#0A0A0A]"
                        }`}
                      >
                        {totalStock}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            product.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-stone-200 text-stone-700"
                          }`}
                        >
                          {product.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {canUpdate ? (
                          <Link
                            href={`/admin/products/${product.id}/edit`}
                            className="text-xs font-semibold text-[#8a6722] hover:underline"
                          >
                            Edit
                          </Link>
                        ) : (
                          <span className="text-xs text-stone-400">â€”</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {totalPages > 1 ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e7e1d8] bg-white px-4 py-3 text-sm shadow-sm">
          <p className="text-stone-600">Page {page} of {totalPages}</p>
          <div className="flex items-center gap-2">
            <Link
              href={`/admin/products?q=${encodeURIComponent(search)}&category=${encodeURIComponent(categoryFilter)}&page=${Math.max(1, page - 1)}`}
              aria-disabled={page <= 1}
              className={`inline-flex h-9 items-center rounded-lg border px-3 ${page <= 1 ? "pointer-events-none border-stone-200 text-stone-300" : "border-stone-300 text-stone-700 hover:bg-[#FAF7F2]"}`}
            >
              Previous
            </Link>
            <Link
              href={`/admin/products?q=${encodeURIComponent(search)}&category=${encodeURIComponent(categoryFilter)}&page=${Math.min(totalPages, page + 1)}`}
              aria-disabled={page >= totalPages}
              className={`inline-flex h-9 items-center rounded-lg border px-3 ${page >= totalPages ? "pointer-events-none border-stone-200 text-stone-300" : "border-stone-300 text-stone-700 hover:bg-[#FAF7F2]"}`}
            >
              Next
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

