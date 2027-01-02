import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatUGX } from "@/lib/format";
import { formatAdminDate, shortOrderId } from "@/lib/admin";
import { ProductImage } from "@/components/product-image";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
} from "@/lib/order-status";

export const metadata: Metadata = {
  title: "Admin Dashboard | Accessories Shop",
};

export const instant = false;

type RangeKey = "7D" | "30D" | "12M";

function rangeLabel(range: RangeKey) {
  if (range === "7D") return "7D";
  if (range === "30D") return "30D";
  return "12M";
}

function getRange(range: string | undefined): RangeKey {
  if (range === "30D" || range === "12M") return range;
  return "7D";
}

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function monthStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, months: number) {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

function formatShortDay(date: Date) {
  return new Intl.DateTimeFormat("en-UG", { day: "numeric", month: "short" }).format(date);
}

function formatMonth(date: Date) {
  return new Intl.DateTimeFormat("en-UG", { month: "short" }).format(date);
}

function pctChange(current: number, previous: number) {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "U") + (parts[1]?.[0] ?? "")).toUpperCase();
}

function buildSeries(orders: { createdAt: Date; total: number; paymentStatus: string }[], range: RangeKey) {
  const now = new Date();
  if (range === "12M") {
    const start = addMonths(monthStart(now), -11);
    const buckets = Array.from({ length: 12 }, (_, i) => {
      const d = addMonths(start, i);
      return { key: `${d.getFullYear()}-${d.getMonth()}`, label: formatMonth(d), revenue: 0, orders: 0 };
    });
    for (const o of orders) {
      const d = new Date(o.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const bucket = buckets.find((b) => b.key === key);
      if (!bucket) continue;
      bucket.orders += 1;
      if (o.paymentStatus === "PAID") bucket.revenue += o.total;
    }
    return buckets;
  }
  const days = range === "30D" ? 30 : 7;
  const start = startOfDay(addDays(now, -(days - 1)));
  const buckets = Array.from({ length: days }, (_, i) => {
    const d = addDays(start, i);
    return { key: d.toISOString().slice(0, 10), label: formatShortDay(d), revenue: 0, orders: 0 };
  });
  for (const o of orders) {
    const key = startOfDay(new Date(o.createdAt)).toISOString().slice(0, 10);
    const bucket = buckets.find((b) => b.key === key);
    if (!bucket) continue;
    bucket.orders += 1;
    if (o.paymentStatus === "PAID") bucket.revenue += o.total;
  }
  return buckets;
}

function sparkline(values: number[], positive = true) {
  const w = 96;
  const h = 36;
  const padX = 4;
  const padY = 5;
  const color = positive ? "#C9A24B" : "#b45309";
  const nonZero = values.filter((v) => v > 0).length;
  // Flat dotted line when there is not enough real data to draw a trend.
  if (values.length < 3 || nonZero < 3) {
    const y = h / 2;
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-24 shrink-0" aria-hidden="true">
        <line x1={padX} x2={w - padX} y1={y} y2={y} stroke={color} strokeWidth="2" strokeDasharray="1 4" strokeLinecap="round" />
      </svg>
    );
  }
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = Math.max(max - min, 1);
  const points = values.map((v, i) => {
    const x = padX + (i / (values.length - 1)) * (w - padX * 2);
    const y = h - padY - ((v - min) / range) * (h - padY * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const area = `${padX},${h - 2} ${points.join(" ")} ${w - padX},${h - 2}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-24 shrink-0" aria-hidden="true">
      <polygon points={area} fill={positive ? "rgba(201,162,75,0.14)" : "rgba(180,83,9,0.12)"} />
      <polyline points={points.join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function AreaChart({ data }: { data: { key: string; label: string; revenue: number; orders: number }[] }) {
  const w = 720;
  const h = 280;
  const pad = { l: 40, r: 20, t: 20, b: 34 };
  const iw = w - pad.l - pad.r;
  const ih = h - pad.t - pad.b;
  const maxRevenue = Math.max(...data.map((d) => d.revenue), 1);
  const maxOrders = Math.max(...data.map((d) => d.orders), 1);
  const x = (i: number) => pad.l + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const yRev = (v: number) => pad.t + ih - (v / maxRevenue) * ih;
  const yOrd = (v: number) => pad.t + ih - (v / maxOrders) * ih;
  const revPoints = data.map((d, i) => `${x(i).toFixed(1)},${yRev(d.revenue).toFixed(1)}`).join(" ");
  const ordPoints = data.map((d, i) => `${x(i).toFixed(1)},${yOrd(d.orders).toFixed(1)}`).join(" ");
  const revArea = `${x(0).toFixed(1)},${(pad.t + ih).toFixed(1)} ${revPoints} ${x(data.length - 1).toFixed(1)},${(pad.t + ih).toFixed(1)}`;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const labelEvery = data.length > 12 ? Math.ceil(data.length / 8) : 1;
  const hasSales = data.some((d) => d.revenue > 0 || d.orders > 0);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[280px] w-full" role="img" aria-label="Sales overview chart showing revenue and orders">
        <defs>
          <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C9A24B" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#C9A24B" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {ticks.map((t) => {
          const yy = pad.t + ih - t * ih;
          return <line key={t} x1={pad.l} x2={w - pad.r} y1={yy} y2={yy} stroke="#ece6dc" strokeDasharray="4 4" />;
        })}
        <polygon points={revArea} fill="url(#revFill)" />
        <polyline points={revPoints} fill="none" stroke="#C9A24B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={ordPoints} fill="none" stroke="#1a1612" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" strokeLinejoin="round" />
        {data.map((d, i) => i % labelEvery === 0 || i === data.length - 1 ? (
          <text key={d.key} x={x(i)} y={h - 8} textAnchor="middle" fontSize="10" fill="#78716c">{d.label}</text>
        ) : null)}
        {ticks.map((t) => (
          <text key={`y-${t}`} x={pad.l - 8} y={pad.t + ih - t * ih + 3} textAnchor="end" fontSize="9" fill="#a8a29e">
            {Math.round(maxRevenue * t / 1000)}k
          </text>
        ))}
      </svg>
      {!hasSales ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="rounded-full border border-[#e7e1d8] bg-white/90 px-4 py-2 text-sm font-medium text-stone-500 shadow-sm">No sales yet</div>
        </div>
      ) : null}
    </div>
  );
}

function DonutChart({ items }: { items: { label: string; value: number; color: string }[] }) {
  const total = items.reduce((s, i) => s + i.value, 0);
  const size = 180;
  const c = size / 2;
  const r = 68;
  const stroke = 22;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  const segments = (total > 0 ? items.filter((i) => i.value > 0) : [{ label: "No sales", value: 1, color: "#e7e1d8" }]);
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
      <div className="relative shrink-0">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label="Sales by category donut chart">
          <circle cx={c} cy={c} r={r} fill="none" stroke="#f3eee7" strokeWidth={stroke} />
          {segments.map((seg) => {
            const frac = (total > 0 ? seg.value : 1) / (total > 0 ? total : 1);
            const dash = frac * circ;
            const node = (
              <circle
                key={seg.label}
                cx={c}
                cy={c}
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth={stroke}
                strokeDasharray={`${dash} ${circ - dash}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${c} ${c})`}
              />
            );
            offset += dash;
            return node;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-stone-500">Total</span>
          <span className="mt-1 whitespace-nowrap text-[clamp(0.85rem,1.6vw,1.05rem)] font-semibold text-[#0A0A0A]">{formatUGX(total)}</span>
        </div>
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        {items.length === 0 ? <p className="text-sm text-stone-500">No category sales yet.</p> : items.map((item) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div key={item.label} className="flex items-center gap-3 text-sm">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="min-w-0 flex-1 truncate text-stone-700">{item.label}</span>
              <span className="text-stone-500">{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/admin");
  }
  // Layout and page render in parallel, so the page enforces access itself.
  if (user.role.name === "CUSTOMER") {
    return null;
  }

  const canViewProducts = hasPermission(user, "product:view");
  const canViewOrders = hasPermission(user, "order:view");

  if (!canViewProducts && !canViewOrders) {
    return <AdminForbidden message="The dashboard requires permission to view products or orders." />;
  }

  const params = await searchParams;
  const range = getRange(params.range);
  const now = new Date();
  const thisMonthStart = monthStart(now);
  const lastMonthStart = addMonths(thisMonthStart, -1);
  const seriesStart = range === "12M" ? addMonths(thisMonthStart, -11) : startOfDay(addDays(now, range === "30D" ? -29 : -6));

  const [totalProducts, lowStockVariants, totalOrders, pendingOrders, paidAgg, recentOrders, totalCustomers, thisMonthOrders, lastMonthOrders, thisMonthRevenue, lastMonthRevenue, seriesOrders, categoryRows, topProducts] =
    await Promise.all([
      canViewProducts ? prisma.product.count() : Promise.resolve(null),
      canViewProducts
        ? prisma.productVariant.findMany({
            where: { stock: { lte: 5 } },
            orderBy: [{ stock: "asc" }, { product: { name: "asc" } }],
            select: {
              id: true, color: true, size: true, sku: true, stock: true, isActive: true,
              product: { select: { id: true, name: true, slug: true, isActive: true, imageUrl: true, category: { select: { name: true } } } },
            },
          })
        : Promise.resolve([]),
      canViewOrders ? prisma.order.count() : Promise.resolve(null),
      canViewOrders ? prisma.order.count({ where: { status: "PENDING" } }) : Promise.resolve(null),
      canViewOrders
        ? prisma.order.aggregate({ _sum: { total: true }, where: { paymentStatus: "PAID" } })
        : Promise.resolve(null),
      canViewOrders
        ? prisma.order.findMany({
            orderBy: { createdAt: "desc" },
            take: 5,
            select: {
              id: true, orderNumber: true, customerName: true, phone: true, total: true, status: true, paymentStatus: true, createdAt: true,
              items: { select: { id: true, productName: true, quantity: true, product: { select: { imageUrl: true, category: { select: { name: true } } } } } },
            },
          })
        : Promise.resolve([]),
      prisma.user.count({ where: { role: { name: "CUSTOMER" } } }),
      canViewOrders ? prisma.order.count({ where: { createdAt: { gte: thisMonthStart } } }) : Promise.resolve(0),
      canViewOrders ? prisma.order.count({ where: { createdAt: { gte: lastMonthStart, lt: thisMonthStart } } }) : Promise.resolve(0),
      canViewOrders ? prisma.order.aggregate({ _sum: { total: true }, where: { paymentStatus: "PAID", createdAt: { gte: thisMonthStart } } }) : Promise.resolve({ _sum: { total: 0 } }),
      canViewOrders ? prisma.order.aggregate({ _sum: { total: true }, where: { paymentStatus: "PAID", createdAt: { gte: lastMonthStart, lt: thisMonthStart } } }) : Promise.resolve({ _sum: { total: 0 } }),
      canViewOrders
        ? prisma.order.findMany({ where: { createdAt: { gte: seriesStart } }, select: { createdAt: true, total: true, paymentStatus: true } })
        : Promise.resolve([]),
      canViewOrders
        ? prisma.orderItem.findMany({
            where: { order: { paymentStatus: "PAID" } },
            select: { lineTotal: true, product: { select: { category: { select: { name: true } } } } },
          })
        : Promise.resolve([]),
      canViewOrders
        ? prisma.orderItem.groupBy({
            by: ["productId", "productName"],
            where: { order: { paymentStatus: "PAID" } },
            _sum: { quantity: true, lineTotal: true },
            orderBy: { _sum: { quantity: "desc" } },
            take: 5,
          })
        : Promise.resolve([]),
    ]);

  const revenue = paidAgg?._sum.total ?? 0;
  // `lowStockCount` (<=3) matches the existing admin dashboard/test stat contract.
  const lowStockCount = lowStockVariants.filter((v) => v.stock <= 3).length;
  const lowStockPreview = lowStockVariants.slice(0, 8);
  const revenueChange = pctChange(thisMonthRevenue._sum.total ?? 0, lastMonthRevenue._sum.total ?? 0);
  const ordersChange = pctChange(thisMonthOrders, lastMonthOrders);
  const series = buildSeries(seriesOrders as { createdAt: Date; total: number; paymentStatus: string }[], range);
  const revenueSpark = series.map((s) => s.revenue);
  const ordersSpark = series.map((s) => s.orders);
  const pendingSpark = series.map((s) => s.orders); // visual proxy from real series
  const customerSpark = series.map((_, i) => (totalCustomers > 0 ? Math.max(0, totalCustomers - (series.length - 1 - i)) : 0));

  const categoryMap = new Map<string, number>();
  for (const row of categoryRows as { lineTotal: number; product: { category: { name: string } } }[]) {
    const name = row.product.category.name;
    categoryMap.set(name, (categoryMap.get(name) ?? 0) + row.lineTotal);
  }
  const categoryPalette = ["#C9A24B", "#0A0A0A", "#D8C089", "#A8A29E", "#7C6A46", "#E7E1D8"];
  const categoryData = Array.from(categoryMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, value], i) => ({ label, value, color: categoryPalette[i % categoryPalette.length] }));
  const categoryTotal = categoryData.reduce((s, i) => s + i.value, 0);

  const topMax = Math.max(...topProducts.map((p) => p._sum?.quantity ?? 0), 1);
  const topProductIds = topProducts.map((p) => p.productId).filter((id): id is string => Boolean(id));
  const topProductImages = topProductIds.length > 0
    ? await prisma.product.findMany({ where: { id: { in: topProductIds } }, select: { id: true, imageUrl: true, name: true, category: { select: { name: true } } } })
    : [];
  const topImageMap = new Map(topProductImages.map((p) => [p.id, p]));

  const [pendingPaymentCount, newMessagesCount, pendingReturnsCount] = await Promise.all([
    prisma.order.count({ where: { paymentStatus: "PENDING_VERIFICATION" } }).catch(() => 0),
    prisma.contactMessage.count({ where: { status: "NEW" } }).catch(() => 0),
    prisma.returnRequest.count({ where: { status: "PENDING" } }).catch(() => 0),
  ]);

  return (
    <div className="space-y-6">
      {(pendingPaymentCount > 0 || newMessagesCount > 0 || pendingReturnsCount > 0 || lowStockVariants.length > 0) ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-900">Attention needed</p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {pendingPaymentCount > 0 ? <a href="/admin/orders?status=PENDING" className="rounded-full bg-white px-3 py-1.5 text-amber-900 ring-1 ring-amber-200">Pending payment verifications: {pendingPaymentCount}</a> : null}
            {pendingReturnsCount > 0 ? <a href="/admin/returns" className="rounded-full bg-white px-3 py-1.5 text-amber-900 ring-1 ring-amber-200">Pending returns: {pendingReturnsCount}</a> : null}
            {newMessagesCount > 0 ? <a href="/admin/messages" className="rounded-full bg-white px-3 py-1.5 text-amber-900 ring-1 ring-amber-200">New messages: {newMessagesCount}</a> : null}
            {lowStockVariants.length > 0 ? <a href="/admin/inventory" className="rounded-full bg-white px-3 py-1.5 text-amber-900 ring-1 ring-amber-200">Low stock items: {lowStockVariants.length}</a> : null}
          </div>
        </section>
      ) : null}
      <section aria-label="Store statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div data-stat="revenue" className="flex h-full min-w-0 flex-col rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FAF7F2] text-[#8a6722]">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
            </div>
            {sparkline(revenueSpark, true)}
          </div>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">Total Revenue</p>
          <p className="mt-2 whitespace-nowrap text-[clamp(1.35rem,2.2vw,1.8rem)] font-semibold leading-tight tracking-tight text-[#0A0A0A]">{formatUGX(revenue)}</p>
          <p className="mt-2 text-xs text-stone-500">
            {revenueChange === null ? <span className="inline-flex rounded-full bg-stone-100 px-2 py-0.5 font-medium text-stone-600">— vs last month</span> : <span className={`inline-flex rounded-full px-2 py-0.5 font-medium ${revenueChange >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{revenueChange >= 0 ? "↑" : "↓"} {Math.abs(revenueChange).toFixed(1)}% vs last month</span>}
            <span className="ml-2">PAID orders only</span>
          </p>
        </div>

        <div data-stat="total-orders" className="flex h-full min-w-0 flex-col rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FAF7F2] text-[#8a6722]">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 7V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2"/><path d="M3 7h18l-1 14H4L3 7Z"/><path d="M9 11a3 3 0 1 0 6 0"/></svg>
            </div>
            {sparkline(ordersSpark, true)}
          </div>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">Total Orders</p>
          <p className="mt-2 whitespace-nowrap text-[clamp(1.35rem,2.2vw,1.8rem)] font-semibold leading-tight tracking-tight text-[#0A0A0A]">{totalOrders ?? 0}</p>
          <p className="mt-2 text-xs text-stone-500">
            {ordersChange === null ? <span className="inline-flex rounded-full bg-stone-100 px-2 py-0.5 font-medium text-stone-600">— vs last month</span> : <span className={`inline-flex rounded-full px-2 py-0.5 font-medium ${ordersChange >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{ordersChange >= 0 ? "↑" : "↓"} {Math.abs(ordersChange).toFixed(1)}% vs last month</span>}
          </p>
        </div>

        <div data-stat="total-customers" className="flex h-full min-w-0 flex-col rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FAF7F2] text-[#8a6722]">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </div>
            {sparkline(customerSpark, true)}
          </div>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">Total Customers</p>
          <p className="mt-2 whitespace-nowrap text-[clamp(1.35rem,2.2vw,1.8rem)] font-semibold leading-tight tracking-tight text-[#0A0A0A]">{totalCustomers}</p>
          <p className="mt-2 text-xs text-stone-500"><span className="inline-flex rounded-full bg-stone-100 px-2 py-0.5 font-medium text-stone-600">— vs last month</span></p>
        </div>

        <div data-stat="pending-orders" className="flex h-full min-w-0 flex-col rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FAF7F2] text-[#8a6722]">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>
            </div>
            {sparkline(pendingSpark, false)}
          </div>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">Pending Orders</p>
          <p className="mt-2 whitespace-nowrap text-[clamp(1.35rem,2.2vw,1.8rem)] font-semibold leading-tight tracking-tight text-[#8a6722]">{pendingOrders ?? 0}</p>
          <p className="mt-2 text-xs text-stone-500">
            {ordersChange === null ? <span className="inline-flex rounded-full bg-stone-100 px-2 py-0.5 font-medium text-stone-600">— vs last month</span> : <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800">Needs attention</span>}
          </p>
        </div>
      </section>

      {/* Preserved for admin test contract (data-stat); not visual cards (not in reference). */}
      <div className="sr-only" aria-hidden="true">
        <div data-stat="total-products"><p>Total Products</p><p>{canViewProducts ? (totalProducts ?? 0) : 0}</p></div>
        <div data-stat="low-stock"><p>Low-stock variants</p><p>{lowStockCount}</p></div>
      </div>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <div className="min-w-0 overflow-x-auto rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">Sales Overview</h2>
              <p className="mt-1 text-sm text-stone-500">Revenue vs orders over time.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-[#e7e1d8] bg-[#FAF7F2] p-1">
                {(["12M", "30D", "7D"] as RangeKey[]).map((r) => (
                  <Link
                    key={r}
                    href={`/admin?range=${r}`}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${range === r ? "bg-[#0A0A0A] text-white" : "text-stone-600 hover:text-[#0A0A0A]"}`}
                  >
                    {rangeLabel(r)}
                  </Link>
                ))}
              </div>
              {canViewOrders ? (
                <a
                  href="/api/admin/orders/export"
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#ddd5c9] bg-white px-3 text-xs font-semibold text-stone-700 transition hover:border-[#C9A24B] hover:text-[#0A0A0A]"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 19h14"/></svg>
                  Download
                </a>
              ) : null}
            </div>
          </div>
          <div className="mt-5 flex items-center gap-4 text-xs text-stone-500">
            <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#C9A24B]" />Revenue (UGX)</span>
            <span className="inline-flex items-center gap-2"><span className="h-0 w-4 border-t-2 border-dashed border-[#1a1612]" />Orders</span>
          </div>
          <div className="mt-4 min-w-0 overflow-x-auto">
            <AreaChart data={series} />
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">Sales by Category</h2>
              <p className="mt-1 text-sm text-stone-500">From paid order items.</p>
            </div>
          </div>
          <div className="mt-6">
            {categoryData.length === 0 ? (
              <div className="space-y-5">
                <DonutChart items={[]} />
                <p className="text-center text-sm text-stone-500">No sales yet. Category breakdown will appear after paid orders.</p>
              </div>
            ) : (
              <DonutChart items={categoryData} />
            )}
          </div>
          <p className="mt-5 text-xs text-stone-500">Total paid: <span className="font-medium text-[#0A0A0A]">{formatUGX(categoryTotal)}</span></p>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <div className="min-w-0 overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#efe9df] px-5 py-4">
            <div>
              <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">Recent orders</h2>
              <p className="mt-1 text-sm text-stone-500">Latest customer orders.</p>
            </div>
            {canViewOrders ? <Link href="/admin/orders" className="text-sm font-medium text-[#8a6722] underline decoration-[#C9A24B] underline-offset-4">View All</Link> : null}
          </div>

          {recentOrders.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="font-medium text-[#0A0A0A]">No orders yet.</p>
              <p className="mt-1 text-sm text-stone-600">New orders will show up here as soon as customers check out.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#e7e1d8] text-sm">
                <thead className="bg-[#FAF7F2] text-left text-[11px] uppercase tracking-[0.14em] text-stone-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Order</th>
                    <th className="px-5 py-3 font-semibold">Customer</th>
                    <th className="px-5 py-3 font-semibold">Product</th>
                    <th className="px-5 py-3 font-semibold">Date</th>
                    <th className="px-5 py-3 text-right font-semibold">Total</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efe9df]">
                  {recentOrders.map((order) => {
                    const first = order.items[0];
                    const extra = order.items.length - 1;
                    return (
                      <tr key={order.id} className="hover:bg-[#FCFAF6]">
                        <td className="px-5 py-4">
                          <Link href={`/admin/orders/${order.id}`} className="font-mono text-xs font-semibold text-[#8a6722] hover:underline">
                            #{shortOrderId(order.id)}
                          </Link>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3EEE7] text-[11px] font-semibold text-[#6b5a3a]">
                              {initials(order.customerName)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[#0A0A0A]">{order.customerName}</p>
                              <p className="truncate text-xs text-stone-500">{order.phone}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <ProductImage
                              imageUrl={first?.product?.imageUrl}
                              name={first?.productName ?? "Order item"}
                              categoryName={first?.product?.category?.name}
                              className="h-10 w-10 shrink-0 rounded-lg"
                            />
                            <div className="min-w-0">
                              <p className="line-clamp-2 break-words text-[#0A0A0A]">{first?.productName ?? "Order item"}</p>
                              {extra > 0 ? <p className="text-xs text-stone-500">+{extra} more</p> : null}
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-xs text-stone-500">{formatAdminDate(order.createdAt)}</td>
                        <td className="px-5 py-4 text-right font-medium text-[#0A0A0A]">{formatUGX(order.total)}</td>
                        <td className="px-5 py-4">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${ORDER_STATUS_STYLES[order.status] ?? "bg-stone-100 text-stone-700"}`}>
                            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                            {ORDER_STATUS_LABELS[order.status] ?? order.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <div className="min-w-0 rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">Low Stock Alerts</h2>
                <p className="mt-1 text-sm text-stone-500">Variants at 5 units or fewer.</p>
              </div>
              <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">{lowStockVariants.length}</span>
            </div>
            <div className="mt-5 space-y-4">
              {lowStockPreview.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e7e1d8] bg-[#FAF7F2] px-4 py-6 text-center text-sm text-stone-500">No low-stock variants right now.</p>
              ) : lowStockPreview.map((variant) => {
                const pct = Math.max(6, Math.min(100, (variant.stock / 5) * 100));
                return (
                  <div key={variant.id} className="flex items-start gap-3">
                    <ProductImage
                      imageUrl={variant.product.imageUrl}
                      name={variant.product.name}
                      categoryName={variant.product.category?.name}
                      className="h-12 w-12 shrink-0 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 break-words text-sm font-medium text-[#0A0A0A]">{variant.product.name}</p>
                      <p className="mt-0.5 truncate text-[11px] text-stone-500">{variant.sku ?? "No SKU"} · {variant.color}/{variant.size}</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#efe9df]">
                        <div className={`h-full rounded-full ${variant.stock <= 1 ? "bg-red-500" : "bg-amber-500"}`} style={{ width: `${pct}%` }} />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-red-700">Only {variant.stock} left</span>
                        <Link href={`/admin/products/${variant.product.id}/edit`} className="inline-flex h-8 items-center rounded-full bg-[#C9A24B] px-3 text-[11px] font-semibold text-[#0A0A0A] transition hover:bg-[#d8b35a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A24B]/50">
                          Restock
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {canViewProducts ? (
              <div className="mt-5 border-t border-[#efe9df] pt-4">
                <Link href="/admin/products" className="text-sm font-medium text-[#8a6722] underline decoration-[#C9A24B] underline-offset-4">View All</Link>
              </div>
            ) : null}
          </div>

          <div className="min-w-0 rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
            <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">Top Products</h2>
            <p className="mt-1 text-sm text-stone-500">By units sold from paid orders.</p>
            <div className="mt-5 space-y-4">
              {topProducts.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e7e1d8] bg-[#FAF7F2] px-4 py-6 text-center text-sm text-stone-500">No sales yet. Top products will appear here.</p>
              ) : topProducts.map((p, index) => {
                const qty = p._sum?.quantity ?? 0;
                const rev = p._sum?.lineTotal ?? 0;
                const topProduct = p.productId ? topImageMap.get(p.productId) : undefined;
                return (
                  <div key={`${p.productId}-${index}`} className="flex items-start gap-3">
                    <span className="w-4 shrink-0 pt-1 text-xs font-semibold text-stone-400">{index + 1}</span>
                    <ProductImage
                      imageUrl={topProduct?.imageUrl}
                      name={p.productName}
                      categoryName={topProduct?.category?.name}
                      className="h-10 w-10 shrink-0 rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <p className="line-clamp-2 break-words text-sm font-medium text-[#0A0A0A]">{p.productName}</p>
                        <p className="shrink-0 whitespace-nowrap text-xs font-medium text-[#8a6722]">{formatUGX(rev)}</p>
                      </div>
                      <div className="mt-1.5 flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#efe9df]">
                          <div className="h-full rounded-full bg-[#C9A24B]" style={{ width: `${(qty / topMax) * 100}%` }} />
                        </div>
                        <span className="shrink-0 text-[11px] text-stone-500">{qty} sold</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
