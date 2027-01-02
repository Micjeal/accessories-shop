import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { ProductForm, type ProductFormInitial } from "@/components/admin/product-form";

export const metadata: Metadata = {
  title: "New Product | Admin | Accessories Shop",
};

export const instant = false;

const emptyInitial: ProductFormInitial = {
  name: "",
  slug: "",
  categoryId: "",
  description: "",
  price: "",
  compareAtPrice: "",
  imageUrl: "",
  attributes: [],
  isActive: true,
  isFeatured: false,
  variants: [{ color: "", size: "", price: "", stock: "0", lowStockThreshold: "", sku: "", isActive: true }],
};

export default async function AdminNewProductPage() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/admin/products/new");
  }
  if (user.role.name === "CUSTOMER") {
    return null;
  }
  if (!hasPermission(user, "product:create")) {
    return (
      <AdminForbidden message="You need the product:create permission to create products." />
    );
  }

  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });

  return (
    <div>
      <header>
        <Link
          href="/admin/products"
          className="text-xs font-medium text-stone-500 transition-colors hover:text-[#0A0A0A]"
        >
          â† Back to products
        </Link>
        <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-[#8a6722]">
          Catalogue
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">
          New product
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          Add a product with at least one variant. The slug is generated automatically from
          the name unless you enter one.
        </p>
      </header>

      <div className="mt-6">
        <ProductForm mode="create" categories={categories} initial={emptyInitial} />
      </div>
    </div>
  );
}

