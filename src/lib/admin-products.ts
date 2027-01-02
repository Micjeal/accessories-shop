import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { AdminError, generateUniqueSku, generateUniqueSlug } from "@/lib/admin";
import type {
  ExistingVariantUpdate,
  NewVariantInput,
  ProductCreateInput,
  ProductUpdateInput,
  VariantUpdateInput,
} from "@/lib/admin-product-input";

const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
  variants: { orderBy: [{ color: "asc" as const }, { size: "asc" as const }] },
} satisfies Prisma.ProductInclude;

function variantKey(color: string, size: string): string {
  return `${color.trim().toLowerCase()}::${size.trim().toLowerCase()}`;
}

async function reserveGeneratedSku(
  tx: Prisma.TransactionClient,
  productName: string,
  color: string,
  size: string,
  usedSkus: Set<string>,
): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const sku = await generateUniqueSku(tx, { productName, color, size });
    if (!usedSkus.has(sku)) return sku;
  }
  throw new AdminError("Could not generate a unique SKU. Please enter one manually.", 409);
}

export async function createProduct(input: ProductCreateInput) {
  return prisma.$transaction(
    async (tx) => {
      const category = await tx.category.findUnique({
        where: { id: input.categoryId },
        select: { id: true },
      });
      if (!category) {
        throw new AdminError("Selected category was not found", 400);
      }

      const combos = new Set<string>();
      for (const variant of input.variants) {
        const key = variantKey(variant.color, variant.size);
        if (combos.has(key)) {
          throw new AdminError(
            `Duplicate variant option "${variant.color} / ${variant.size}". Each color and size combination must be unique.`,
            400,
          );
        }
        combos.add(key);
      }

      let slug: string;
      if (input.slug) {
        const conflict = await tx.product.findUnique({
          where: { slug: input.slug },
          select: { id: true },
        });
        if (conflict) {
          throw new AdminError(`A product with the slug "${input.slug}" already exists`, 409);
        }
        slug = input.slug;
      } else {
        slug = await generateUniqueSlug(tx, input.name);
      }

      const usedSkus = new Set<string>();
      const variantData: {
        color: string;
        size: string;
        price: number;
        stock: number;
        sku: string;
        isActive: boolean;
        lowStockThreshold: number | null;
      }[] = [];

      for (const variant of input.variants) {
        let sku: string;
        if (variant.sku) {
          if (usedSkus.has(variant.sku)) {
            throw new AdminError(`SKU "${variant.sku}" is used more than once in this product`, 400);
          }
          const owner = await tx.productVariant.findUnique({
            where: { sku: variant.sku },
            select: { id: true },
          });
          if (owner) {
            throw new AdminError(`SKU "${variant.sku}" is already in use`, 409);
          }
          sku = variant.sku;
        } else {
          sku = await reserveGeneratedSku(tx, input.name, variant.color, variant.size, usedSkus);
        }
        usedSkus.add(sku);
        variantData.push({
          color: variant.color,
          size: variant.size,
          price: variant.price,
          stock: variant.stock,
          sku,
          isActive: variant.isActive,
          lowStockThreshold: variant.lowStockThreshold,
        });
      }

      return tx.product.create({
        data: {
          name: input.name,
          slug,
          description: input.description,
          price: input.price,
          compareAtPrice: input.compareAtPrice,
          imageUrl: input.imageUrl,
          attributes:
            input.attributes === null
              ? Prisma.DbNull
              : (input.attributes as Prisma.InputJsonValue),
          isActive: input.isActive,
          isFeatured: input.isFeatured,
          categoryId: input.categoryId,
          variants: { create: variantData },
        },
        include: productInclude,
      });
    },
    { timeout: 30000 },
  );
}

type VariantPlan =
  | {
      kind: "update";
      id: string;
      color: string;
      size: string;
      price: number;
      stock: number;
      /** undefined = keep existing SKU, null = auto-generate, string = explicit. */
      sku: string | null | undefined;
      isActive: boolean;
      lowStockThreshold: number | null | undefined;
    }
  | {
      kind: "create";
      input: NewVariantInput;
      color: string;
      size: string;
      price: number;
      stock: number;
      isActive: boolean;
      lowStockThreshold: number | null;
    };

export async function updateProduct(id: string, input: ProductUpdateInput) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id },
        include: { variants: true },
      });
      if (!existing) {
        throw new AdminError("Product not found", 404);
      }

      const nextName = input.name ?? existing.name;

      // --- resolve slug ---
      let nextSlug: string | undefined;
      if (input.slug !== undefined) {
        if (input.slug === null) {
          nextSlug = await generateUniqueSlug(tx, nextName, existing.id);
        } else if (input.slug !== existing.slug) {
          const conflict = await tx.product.findUnique({
            where: { slug: input.slug },
            select: { id: true },
          });
          if (conflict && conflict.id !== existing.id) {
            throw new AdminError(`A product with the slug "${input.slug}" already exists`, 409);
          }
          nextSlug = input.slug;
        }
      }

      if (input.categoryId !== undefined) {
        const category = await tx.category.findUnique({
          where: { id: input.categoryId },
          select: { id: true },
        });
        if (!category) {
          throw new AdminError("Selected category was not found", 400);
        }
      }

      // --- variants ---
      if (input.variants !== undefined) {
        const rawVariants: VariantUpdateInput[] = input.variants;
        const existingById = new Map(existing.variants.map((variant) => [variant.id, variant]));
        const seenIds = new Set<string>();

        for (const variant of rawVariants) {
          if ("id" in variant && variant.id) {
            if (!existingById.has(variant.id)) {
              throw new AdminError(
                "One or more variants do not belong to this product. Refresh and try again.",
                400,
              );
            }
            if (seenIds.has(variant.id)) {
              throw new AdminError("Each variant can appear only once", 400);
            }
            seenIds.add(variant.id);
          }
        }

        const removed = existing.variants.filter((variant) => !seenIds.has(variant.id));

        // Deleting a variant that appears on past orders is blocked. OrderItem
        // snapshots already keep history readable, but keeping the variant row
        // (inactive) preserves the link between past orders and the catalogue.
        for (const variant of removed) {
          const refs = await tx.orderItem.count({ where: { variantId: variant.id } });
          if (refs > 0) {
            throw new AdminError(
              `Cannot delete variant "${variant.color} / ${variant.size}" because it is referenced by ${refs} order item${refs === 1 ? "" : "s"}. Mark the variant inactive instead so past orders stay linked.`,
              409,
            );
          }
        }

        const plans: VariantPlan[] = [];
        for (const variant of rawVariants) {
          if ("id" in variant && variant.id) {
            const update = variant as ExistingVariantUpdate;
            const current = existingById.get(update.id)!;
            plans.push({
              kind: "update",
              id: current.id,
              color: update.color ?? current.color,
              size: update.size ?? current.size,
              price: update.price ?? current.price,
              stock: update.stock ?? current.stock,
              sku: update.sku,
              isActive: update.isActive ?? current.isActive,
              lowStockThreshold:
                update.lowStockThreshold === undefined
                  ? current.lowStockThreshold
                  : update.lowStockThreshold,
            });
          } else {
            const created = variant as NewVariantInput;
            plans.push({
              kind: "create",
              input: created,
              color: created.color,
              size: created.size,
              price: created.price,
              stock: created.stock,
              isActive: created.isActive,
              lowStockThreshold: created.lowStockThreshold,
            });
          }
        }

        const combos = new Set<string>();
        for (const plan of plans) {
          const key = variantKey(plan.color, plan.size);
          if (combos.has(key)) {
            throw new AdminError(
              `Duplicate variant option "${plan.color} / ${plan.size}". Each color and size combination must be unique within the product.`,
              400,
            );
          }
          combos.add(key);
        }

        // Removed variants had no order items (checked above). Delete them first
        // so their SKUs/options are free for the remaining variants. Any later
        // error rolls the whole transaction back.
        for (const variant of removed) {
          await tx.productVariant.delete({ where: { id: variant.id } });
        }

        const usedSkus = new Set<string>();
        const resolvedSkus = new Map<string, string>();

        for (let index = 0; index < plans.length; index++) {
          const plan = plans[index];
          const planKey = plan.kind === "update" ? plan.id : `new:${index}`;
          let explicitSku: string | null = null;
          let keepCurrentSku: string | null = null;

          if (plan.kind === "update") {
            if (plan.sku === undefined) {
              keepCurrentSku = existingById.get(plan.id)?.sku ?? null;
            } else if (plan.sku !== null) {
              explicitSku = plan.sku;
            }
          } else if (plan.input.sku) {
            explicitSku = plan.input.sku;
          }

          let sku: string;
          if (explicitSku) {
            if (usedSkus.has(explicitSku)) {
              throw new AdminError(
                `SKU "${explicitSku}" is used more than once in this update`,
                400,
              );
            }
            const owner = await tx.productVariant.findUnique({
              where: { sku: explicitSku },
              select: { id: true },
            });
            if (owner && !(plan.kind === "update" && owner.id === plan.id)) {
              throw new AdminError(`SKU "${explicitSku}" is already in use`, 409);
            }
            sku = explicitSku;
          } else if (keepCurrentSku) {
            if (usedSkus.has(keepCurrentSku)) {
              throw new AdminError(
                `SKU "${keepCurrentSku}" is used more than once in this update`,
                400,
              );
            }
            sku = keepCurrentSku;
          } else {
            sku = await reserveGeneratedSku(
              tx,
              nextName,
              plan.color,
              plan.size,
              usedSkus,
            );
          }

          usedSkus.add(sku);
          resolvedSkus.set(planKey, sku);
        }

        for (let index = 0; index < plans.length; index++) {
          const plan = plans[index];
          if (plan.kind === "update") {
            await tx.productVariant.update({
              where: { id: plan.id },
              data: {
                color: plan.color,
                size: plan.size,
                price: plan.price,
                stock: plan.stock,
                sku: resolvedSkus.get(plan.id)!,
                isActive: plan.isActive,
                ...(plan.lowStockThreshold !== undefined
                  ? { lowStockThreshold: plan.lowStockThreshold }
                  : {}),
              },
            });
          } else {
            await tx.productVariant.create({
              data: {
                productId: existing.id,
                color: plan.color,
                size: plan.size,
                price: plan.price,
                stock: plan.stock,
                sku: resolvedSkus.get(`new:${index}`)!,
                isActive: plan.isActive,
                lowStockThreshold: plan.lowStockThreshold,
              },
            });
          }
        }
      }

      // --- scalar fields ---
      const data: Prisma.ProductUpdateInput = {};
      if (input.name !== undefined) data.name = input.name;
      if (nextSlug !== undefined) data.slug = nextSlug;
      if (input.categoryId !== undefined) data.category = { connect: { id: input.categoryId } };
      if (input.description !== undefined) data.description = input.description;
      if (input.price !== undefined) data.price = input.price;
      if (input.compareAtPrice !== undefined) data.compareAtPrice = input.compareAtPrice;
      if (input.imageUrl !== undefined) data.imageUrl = input.imageUrl;
      if (input.attributes !== undefined) {
        data.attributes =
          input.attributes === null
            ? Prisma.DbNull
            : (input.attributes as Prisma.InputJsonValue);
      }
      if (input.isActive !== undefined) data.isActive = input.isActive;
      if (input.isFeatured !== undefined) data.isFeatured = input.isFeatured;

      if (Object.keys(data).length > 0) {
        await tx.product.update({ where: { id: existing.id }, data });
      }

      return tx.product.findUniqueOrThrow({
        where: { id: existing.id },
        include: productInclude,
      });
    },
    { timeout: 30000 },
  );
}

export type DeleteProductResult = {
  id: string;
  name: string;
  slug: string;
  mode: "soft" | "hard";
  isActive: boolean;
  message: string;
};

export async function deleteProduct(id: string): Promise<DeleteProductResult> {
  return prisma.$transaction(
    async (tx) => {
      const product = await tx.product.findUnique({
        where: { id },
        select: { id: true, name: true, slug: true, isActive: true },
      });
      if (!product) {
        throw new AdminError("Product not found", 404);
      }

      const orderHistory = await tx.orderItem.count({ where: { productId: id } });

      if (orderHistory > 0) {
        // Soft delete: keep the row (and variants) so past orders stay linked
        // and item snapshots remain intact; hidden from the shop via isActive.
        await tx.product.update({ where: { id }, data: { isActive: false } });
        return {
          id: product.id,
          name: product.name,
          slug: product.slug,
          mode: "soft",
          isActive: false,
          message: `"${product.name}" has order history, so it was deactivated (soft-deleted) and hidden from the shop. Past orders keep their item details.`,
        };
      }

      // Hard delete only when no order item references the product.
      await tx.product.delete({ where: { id } });
      return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        mode: "hard",
        isActive: false,
        message: `"${product.name}" had no order history and was permanently deleted along with its variants.`,
      };
    },
    { timeout: 30000 },
  );
}
