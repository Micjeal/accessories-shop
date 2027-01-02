import { prisma } from "@/lib/db";
import { cacheLife, cacheTag } from "next/cache";

const catalogCardSelect = {
  id: true,
  name: true,
  slug: true,
  price: true,
  imageUrl: true,
  isFeatured: true,
  category: { select: { name: true, slug: true } },
  variants: { select: { id: true, color: true, size: true, price: true, stock: true } },
} as const;

function getSort(sort: string) {
  switch (sort) {
    case "price-asc":
      return [{ price: "asc" as const }, { name: "asc" as const }];
    case "price-desc":
      return [{ price: "desc" as const }, { name: "asc" as const }];
    case "name":
      return [{ name: "asc" as const }];
    default:
      return [{ isFeatured: "desc" as const }, { name: "asc" as const }];
  }
}

export async function getCatalogCategories() {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  return prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, slug: true, imageUrl: true, description: true },
  });
}

export async function getNavCategories() {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  return prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { name: true, slug: true },
  });
}

export async function getCatalogCategoriesWithCounts() {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  return prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { products: { where: { isActive: true } } } },
    },
  });
}

export async function getHomeProducts() {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  return prisma.product.findMany({
    where: { isActive: true },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    take: 24,
    select: catalogCardSelect,
  });
}

export async function getRecommendedProducts() {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  return prisma.product.findMany({
    where: { isActive: true },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    take: 8,
    select: catalogCardSelect,
  });
}

export async function getActiveBanners() {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  const now = new Date();
  return prisma.banner.findMany({
    where: {
      isActive: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
}

export async function getCategoryWithProducts(slug: string, sort: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  return prisma.category.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      imageUrl: true,
      products: {
        where: { isActive: true },
        orderBy: getSort(sort),
        take: 60,
        select: catalogCardSelect,
      },
    },
  });
}

export async function getCategoryMeta(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  return prisma.category.findUnique({
    where: { slug },
    select: { name: true, description: true },
  });
}

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  return prisma.product.findFirst({
    where: { slug, isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      price: true,
      imageUrl: true,
      attributes: true,
      category: { select: { id: true, name: true, slug: true } },
      variants: {
        where: { isActive: true },
        orderBy: [{ color: "asc" }, { size: "asc" }],
        select: {
          id: true,
          color: true,
          size: true,
          price: true,
          stock: true,
        },
      },
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
        select: { id: true, url: true, isPrimary: true, sortOrder: true },
      },
    },
  });
}

export async function getProductMeta(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  return prisma.product.findFirst({
    where: { slug, isActive: true },
    select: { name: true, description: true },
  });
}

export async function getRelatedProducts(categoryId: string, excludeProductId: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  return prisma.product.findMany({
    where: {
      isActive: true,
      categoryId,
      id: { not: excludeProductId },
    },
    orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
    take: 4,
    select: {
      id: true,
      name: true,
      slug: true,
      price: true,
      imageUrl: true,
      isFeatured: true,
      category: { select: { name: true, slug: true } },
      variants: { select: { stock: true } },
    },
  });
}
