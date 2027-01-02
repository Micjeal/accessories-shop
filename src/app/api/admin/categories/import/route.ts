import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { AdminError, slugify } from "@/lib/admin";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";

const MAX_IMPORT_ROWS = 500;

type CsvRow = Record<string, string>;

function str(row: CsvRow, key: string): string {
  const v = row[key];
  return typeof v === "string" ? v.trim() : "";
}

export async function POST(request: Request) {
  try {
    await requirePermission("product:update");
    const body = await readJsonObject(request);
    const dryRun = body.dryRun === true;
    const rows = Array.isArray(body.rows) ? (body.rows as CsvRow[]) : null;
    if (!rows || rows.length === 0) throw new AdminError("No rows provided.", 400);
    if (rows.length > MAX_IMPORT_ROWS) throw new AdminError(`Cannot import more than ${MAX_IMPORT_ROWS} rows at a time.`, 400);

    const existing = await prisma.category.findMany({ select: { id: true, slug: true } });
    const bySlug = new Map(existing.map((c) => [c.slug, c.id]));

    const preview = rows.map((row, index) => {
      const line = index + 2;
      const errors: string[] = [];
      const name = str(row, "name");
      const slug = slugify(str(row, "slug") || name);
      if (!name) errors.push("name is required");
      else if (name.length > 80) errors.push("name must be at most 80 characters");
      if (!slug) errors.push("could not derive a valid slug");
      const sortRaw = str(row, "sortOrder");
      let sortOrder: number | null = null;
      if (sortRaw !== "") {
        sortOrder = Number(sortRaw);
        if (!Number.isInteger(sortOrder) || sortOrder < 0) errors.push("sortOrder must be a non-negative whole number");
      }
      const action = errors.length ? "skip" : bySlug.has(slug) ? "update" : "create";
      return { line, slug, name: name || "(unnamed)", action, errors };
    });

    if (dryRun) {
      return NextResponse.json({
        dryRun: true,
        rows: preview,
        summary: {
          total: preview.length,
          creates: preview.filter((r) => r.action === "create").length,
          updates: preview.filter((r) => r.action === "update").length,
          skipped: preview.filter((r) => r.action === "skip").length,
        },
      });
    }

    const applied: { line: number; slug: string; ok: boolean; error?: string }[] = [];
    let succeeded = 0;
    let failed = 0;

    for (let index = 0; index < rows.length; index++) {
      const row = rows[index];
      const p = preview[index];
      if (p.action === "skip") {
        failed++;
        applied.push({ line: p.line, slug: p.slug, ok: false, error: p.errors.join("; ") });
        continue;
      }
      try {
        const name = str(row, "name");
        const slug = p.slug;
        const description = str(row, "description") || null;
        const imageUrl = str(row, "imageUrl") || null;
        const sortRaw = str(row, "sortOrder");
        const sortOrder = sortRaw === "" ? undefined : Number(sortRaw);
        const data = { name, description, imageUrl, ...(sortOrder !== undefined ? { sortOrder } : {}) };

        if (bySlug.has(slug)) {
          await prisma.category.update({ where: { slug }, data });
        } else {
          await prisma.category.create({ data: { slug, ...data } });
          bySlug.set(slug, "");
        }
        succeeded++;
        applied.push({ line: p.line, slug, ok: true });
      } catch (error) {
        failed++;
        applied.push({
          line: p.line,
          slug: p.slug,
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
    return adminErrorResponse(error, "admin.categories.import");
  }
}
