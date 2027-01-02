import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { AdminError, slugify } from "@/lib/admin";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { createProduct } from "@/lib/admin-products";
import type { ProductCreateInput } from "@/lib/admin-product-input";

const MAX_IMPORT_ROWS = 500;

type CsvRow = Record<string, string>;

type RowResult = {
  line: number;
  slug: string;
  name: string;
  action: "create" | "update" | "skip";
  errors: string[];
};

function str(row: CsvRow, key: string): string {
  const v = row[key];
  return typeof v === "string" ? v.trim() : "";
}

function parseIntField(value: string, label: string, errors: string[]): number | null {
  if (value === "") return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 1_000_000_000) {
    errors.push(`${label} must be a non-negative whole number`);
    return null;
  }
  return n;
}

function parseBoolField(value: string, fallback: boolean): boolean {
  const v = value.toLowerCase();
  if (v === "true" || v === "1" || v === "yes") return true;
  if (v === "false" || v === "0" || v === "no") return false;
  return fallback;
}

async function validateRows(rows: CsvRow[]) {
  const results: RowResult[] = [];
  const slugs = rows.map((row) => slugify(str(row, "slug") || str(row, "name")));
  const categories = await prisma.category.findMany({ select: { id: true, slug: true } });
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c.id]));
  const existing = await prisma.product.findMany({
    where: { slug: { in: slugs.filter(Boolean) } },
    select: { slug: true },
  });
  const existingSlugs = new Set(existing.map((p) => p.slug));

  rows.forEach((row, index) => {
    const line = index + 2; // header is line 1
    const errors: string[] = [];
    const name = str(row, "name");
    const slug = slugs[index];
    if (!name) errors.push("name is required");
    else if (name.length > 120) errors.push("name must be at most 120 characters");
    if (!slug) errors.push("could not derive a valid slug from slug/name");

    const isCreate = slug ? !existingSlugs.has(slug) : false;
    const priceRaw = str(row, "price");
    const price = parseIntField(priceRaw, "price", errors);
    if (isCreate && price === null) errors.push("price is required for new products");

    const compareAt = parseIntField(str(row, "compareAtPrice"), "compareAtPrice", errors);
    parseIntField(str(row, "stock"), "stock", errors);
    void compareAt;

    const categorySlug = str(row, "categorySlug");
    if (categorySlug) {
      const categoryId = categoryBySlug.get(slugify(categorySlug));
      if (!categoryId) errors.push(`unknown categorySlug "${categorySlug}"`);
    } else if (isCreate) {
      errors.push("categorySlug is required for new products");
    }

    results.push({
      line,
      slug: slug || "",
      name: name || "(unnamed)",
      action: errors.length ? "skip" : isCreate ? "create" : "update",
      errors,
    });
  });

  return { results, categoryBySlug };
}

export async function POST(request: Request) {
  try {
    await requirePermission("product:update");
    const body = await readJsonObject(request);
    const dryRun = body.dryRun === true;
    const rows = Array.isArray(body.rows) ? (body.rows as CsvRow[]) : null;
    if (!rows || rows.length === 0) throw new AdminError("No rows provided.", 400);
    if (rows.length > MAX_IMPORT_ROWS) throw new AdminError(`Cannot import more than ${MAX_IMPORT_ROWS} rows at a time.`, 400);
    if (!rows.every((r) => r && typeof r === "object" && !Array.isArray(r))) {
      throw new AdminError("Each row must be an object of column name to value.", 400);
    }

    const { results, categoryBySlug } = await validateRows(rows);

    if (dryRun) {
      return NextResponse.json({
        dryRun: true,
        rows: results,
        summary: {
          total: results.length,
          creates: results.filter((r) => r.action === "create").length,
          updates: results.filter((r) => r.action === "update").length,
          skipped: results.filter((r) => r.action === "skip").length,
        },
      });
    }

    const applied: { line: number; slug: string; ok: boolean; error?: string }[] = [];
    let succeeded = 0;
    let failed = 0;

    for (let index = 0; index < rows.length; index++) {
      const row = rows[index];
      const preview = results[index];
      if (preview.action === "skip") {
        failed++;
        applied.push({ line: preview.line, slug: preview.slug, ok: false, error: preview.errors.join("; ") });
        continue;
      }
      try {
        const slug = preview.slug;
        const name = str(row, "name");
        const description = str(row, "description");
        const price = Number(str(row, "price"));
        const compareAtRaw = str(row, "compareAtPrice");
        const compareAtPrice = compareAtRaw === "" ? null : Number(compareAtRaw);
        const imageUrl = str(row, "imageUrl") || null;
        const isActive = parseBoolField(str(row, "isActive"), true);
        const isFeatured = parseBoolField(str(row, "isFeatured"), false);
        const categorySlug = str(row, "categorySlug");
        const categoryId = categorySlug ? categoryBySlug.get(slugify(categorySlug))! : null;
        const stockRaw = str(row, "stock");
        const stock = stockRaw === "" ? 0 : Number(stockRaw);

        if (preview.action === "update") {
          const data: Record<string, unknown> = {};
          if (str(row, "name")) data.name = name;
          if (description) data.description = description;
          if (str(row, "price") !== "") data.price = price;
          if (compareAtRaw !== "") data.compareAtPrice = compareAtPrice;
          if (imageUrl !== null) data.imageUrl = imageUrl;
          if (str(row, "isActive") !== "") data.isActive = isActive;
          if (str(row, "isFeatured") !== "") data.isFeatured = isFeatured;
          if (categoryId) data.category = { connect: { id: categoryId } };
          await prisma.product.update({ where: { slug }, data });
        } else {
          const input: ProductCreateInput = {
            name,
            slug,
            categoryId: categoryId!,
            description: description || "Imported product",
            price,
            compareAtPrice,
            imageUrl,
            attributes: null,
            isActive,
            isFeatured,
            variants: [
              {
                color: "Standard",
                size: "One Size",
                price,
                stock,
                sku: null,
                isActive: true,
                lowStockThreshold: null,
              },
            ],
          };
          await createProduct(input);
        }
        succeeded++;
        applied.push({ line: preview.line, slug, ok: true });
      } catch (error) {
        failed++;
        applied.push({
          line: preview.line,
          slug: preview.slug,
          ok: false,
          error: error instanceof Error ? error.message : "Import failed",
        });
      }
    }

    revalidateTag("catalog", "max");
    return NextResponse.json({
      dryRun: false,
      applied,
      summary: { total: rows.length, succeeded, failed },
    });
  } catch (error) {
    return adminErrorResponse(error, "admin.products.import");
  }
}
