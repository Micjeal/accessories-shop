// Shared analytics range helpers (safe for server components and route handlers).

export const ANALYTICS_RANGES = ["7D", "30D", "90D", "12M"] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export function resolveAnalyticsRange(value: string | undefined): AnalyticsRange {
  if (value === "30D" || value === "90D" || value === "12M") return value;
  return "7D";
}

export function analyticsRangeLabel(range: AnalyticsRange): string {
  return range;
}

/** Inclusive start-of-range instant for the given range, relative to `now`. */
export function analyticsRangeStart(range: AnalyticsRange, now: Date = new Date()): Date {
  if (range === "12M") {
    return new Date(now.getFullYear(), now.getMonth() - 11, 1);
  }
  const days = range === "90D" ? 90 : range === "30D" ? 30 : 7;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return start;
}
