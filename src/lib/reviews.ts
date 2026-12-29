import { prisma } from "@/lib/db";

export type ReviewSummary = { average: number; count: number };

export function maskReviewerName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Customer";
  const first = parts[0];
  const lastInitial = parts.length > 1 ? `${parts[parts.length - 1][0]?.toUpperCase() ?? ""}.` : "";
  return lastInitial ? `${first} ${lastInitial}` : first;
}

export async function getReviewSummaries(productIds: string[]): Promise<Map<string, ReviewSummary>> {
  if (productIds.length === 0) return new Map();
  const rows = await prisma.review.groupBy({
    by: ["productId"],
    where: { productId: { in: productIds }, status: "APPROVED" },
    _avg: { rating: true },
    _count: { _all: true },
  });
  const map = new Map<string, ReviewSummary>();
  for (const row of rows) {
    map.set(row.productId, {
      average: row._avg.rating ? Math.round(row._avg.rating * 10) / 10 : 0,
      count: row._count._all,
    });
  }
  return map;
}

export function formatRating(rating: number): string {
  return rating.toFixed(1).replace(/\.0$/, ".0");
}
