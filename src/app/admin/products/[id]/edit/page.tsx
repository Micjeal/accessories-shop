import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import {
  ProductForm,
  type ProductFormAttributeRow,
  type ProductFormInitial,
} from "@/components/admin/product-form";
import { ProductImagesManager } from "@/components/admin/product-images-manager";

export const metadata: Metadata = {
  title: "Edit Product | Admin | Accessories Shop",
};

export const instant = false;

type AdminEditProductPageProps = {
  params: Promise<{ id: string }>;
};

function attributeRows(attributes: unknown): ProductFormAttributeRow[] {
  if (!attributes || typeof attributes !== "object" || Array.isArray(attributes)) {
    return [];
  }
  return Object.entries(attributes).map(([key, value]) => ({
    key,
    value: typeof value === "string" ? value : String(value),
  }));
}

export default async function AdminEditProductPage({ params }: AdminEditProductPageProps) {
  await connection();
  const { id } = await params;

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/admin/products/${id}/edit`)}`);
  }
  if (user.role.name === "CUSTOMER") {
    return null;
  }
  if (!hasPermission(user, "product:update")) {
    return (
      <AdminForbidden message="You need the product:update permission to edit products." />
    );
  }

  const [product, categories] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        categoryId: true,
        description: true,
        price: true,
        compareAtPrice: true,
        imageUrl: true,
        attributes: true,
        isActive: true,
        isFeatured: true,
        variants: {
          orderBy: [{ color: "asc" }, { size: "asc" }],
          select: {
            id: true,
            color: true,
            size: true,
            price: true,
            stock: true,
            lowStockThreshold: true,
            sku: true,
            isActive: true,
          },
        },
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
          select: { id: true, url: true, isPrimary: true, sortOrder: true },
        },
      },
    }),
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
  ]);

  if (!product) {
    notFound();
  }

  const initial: ProductFormInitial = {
    name: product.name,
    slug: product.slug,
    categoryId: product.categoryId,
    description: product.description,
    price: String(product.price),
    compareAtPrice:
      product.compareAtPrice === null ? "" : String(product.compareAtPrice),
    imageUrl: product.imageUrl ?? "",
    attributes: attributeRows(product.attributes),
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      color: variant.color,
      size: variant.size,
      price: String(variant.price),
      stock: String(variant.stock),
      lowStockThreshold:
        variant.lowStockThreshold === null ? "" : String(variant.lowStockThreshold),
      sku: variant.sku ?? "",
      isActive: variant.isActive,
    })),
  };

  const canDelete = hasPermission(user, "product:delete");

  return (
    <div>
      <header>
        <Link
          href="/admin/products"
          className="text-xs font-medium text-stone-500 transition-colors hover:text-[#0A0A0A]"
        >
          ← Back to products
        </Link>
        <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-[#8a6722]">
          Catalogue
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">
          Edit product
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          Update details and variants. Past orders store their own item snapshots, so
          editing a variant never changes order history. Variants that appear on orders
          cannot be deleted — mark them inactive instead.
        </p>
      </header>

      <div className="mt-6">
        <ProductForm
          mode="edit"
          productId={product.id}
          categories={categories}
          initial={initial}
          canDelete={canDelete}
        />
        <ProductImagesManager productId={product.id} initialImages={product.images} />
      </div>
    </div>
  );
}
