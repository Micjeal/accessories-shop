import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatUGX } from "@/lib/format";
import { formatAdminDate } from "@/lib/admin";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { ProductImage } from "@/components/product-image";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_STYLES,
} from "@/lib/order-status";
import {
  ANALYTICS_RANGES,
  analyticsRangeStart,
  resolveAnalyticsRange,
  type AnalyticsRange,
} from "@/lib/analytics";

export const metadata: Metadata = {
  title: "Analytics | Accessories Shop",
};

export const instant = false;

type Bucket = { key: string; label: string; revenue: number; orders: number; customers: number };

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

function buildBuckets(range: AnalyticsRange): Bucket[] {
  const now = new Date();
  if (range === "12M") {
    const start = addMonths(monthStart(now), -11);
    return Array.from({ length: 12 }, (_, i) => {
      const d = addMonths(start, i);
      return {
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: new Intl.DateTimeFormat("en-UG", { month: "short" }).format(d),
        revenue: 0,
        orders: 0,
        customers: 0,
      };
    });
  }
  const days = range === "90D" ? 90 : range === "30D" ? 30 : 7;
  const start = startOfDay(addDays(now, -(days - 1)));
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(start, i);
    return {
      key: d.toISOString().slice(0, 10),
      label: new Intl.DateTimeFormat("en-UG", { day: "numeric", month: "short" }).format(d),
      revenue: 0,
      orders: 0,
      customers: 0,
    };
  });
}

function bucketKey(date: Date, range: AnalyticsRange): string {
  if (range === "12M") return `${date.getFullYear()}-${date.getMonth()}`;
  return startOfDay(date).toISOString().slice(0, 10);
}

function AreaChart({ data }: { data: Bucket[] }) {
  const w = 720;
  const h = 280;
  const pad = { l: 48, r: 20, t: 20, b: 34 };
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
  const labelEvery = data.length > 12 ? Math.ceil(data.length / 9) : 1;
  const hasSales = data.some((d) => d.revenue > 0 || d.orders > 0);

  return (
    <div className="relative min-w-0">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[280px] w-full" role="img" aria-label="Analytics sales chart showing revenue and orders">
        <defs>
          <linearGradient id="anaRevFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C9A24B" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#C9A24B" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {ticks.map((t) => {
          const yy = pad.t + ih - t * ih;
          return <line key={t} x1={pad.l} x2={w - pad.r} y1={yy} y2={yy} stroke="#ece6dc" strokeDasharray="4 4" />;
        })}
        <polygon points={revArea} fill="url(#anaRevFill)" />
        <polyline points={revPoints} fill="none" stroke="#C9A24B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={ordPoints} fill="none" stroke="#1a1612" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" strokeLinejoin="round" />
        {data.map((d, i) => (i % labelEvery === 0 || i === data.length - 1 ? (
          <text key={d.key} x={x(i)} y={h - 8} textAnchor="middle" fontSize="10" fill="#78716c">{d.label}</text>
        ) : null))}
        {ticks.map((t) => (
          <text key={`y-${t}`} x={pad.l - 8} y={pad.t + ih - t * ih + 3} textAnchor="end" fontSize="9" fill="#a8a29e">
            {Math.round((maxRevenue * t) / 1000)}k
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

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex h-full min-w-0 flex-col rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">{label}</p>
      <p className="mt-2 whitespace-nowrap text-[clamp(1.35rem,2.2vw,1.8rem)] font-semibold leading-tight tracking-tight text-[#0A0A0A]">{value}</p>
      <p className="mt-2 text-xs text-stone-500">{hint}</p>
    </div>
  );
}

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/admin/analytics");
  }
  if (user.role.name === "CUSTOMER") {
    return null;
  }
  if (!hasPermission(user, "analytics:view")) {
    return (
      <AdminForbidden message="Analytics requires the analytics:view permission." />
    );
  }

  const params = await searchParams;
  const range = resolveAnalyticsRange(params.range);
  const start = analyticsRangeStart(range);
  const canExport = hasPermission(user, "order:view");

  const [ordersInRange, paidItems, newCustomers, lowStock] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: start } },
      select: {
        id: true, customerName: true, phone: true, total: true,
        status: true, paymentStatus: true, createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.orderItem.findMany({
      where: { order: { paymentStatus: "PAID", createdAt: { gte: start } } },
      select: {
        productId: true, productName: true, quantity: true, lineTotal: true,
        product: { select: { imageUrl: true, category: { select: { name: true } } } },
      },
    }),
    prisma.user.findMany({
      where: { role: { name: "CUSTOMER" }, createdAt: { gte: start } },
      select: { createdAt: true },
    }),
    prisma.productVariant.findMany({
      where: { stock: { lte: 5 } },
      orderBy: [{ stock: "asc" }, { product: { name: "asc" } }],
      take: 8,
      select: {
        id: true, color: true, size: true, sku: true, stock: true,
        product: { select: { id: true, name: true, imageUrl: true, category: { select: { name: true } } } },
      },
    }),
  ]);

  // Series (revenue = PAID totals per bucket; orders = all orders per bucket)
  const buckets = buildBuckets(range);
  const bucketByKey = new Map(buckets.map((b) => [b.key, b]));
  for (const o of ordersInRange) {
    const bucket = bucketByKey.get(bucketKey(new Date(o.createdAt), range));
    if (!bucket) continue;
    bucket.orders += 1;
    if (o.paymentStatus === "PAID") bucket.revenue += o.total;
  }
  for (const c of newCustomers) {
    const bucket = bucketByKey.get(bucketKey(new Date(c.createdAt), range));
    if (bucket) bucket.customers += 1;
  }

  const paidOrders = ordersInRange.filter((o) => o.paymentStatus === "PAID");
  const revenue = paidOrders.reduce((s, o) => s + o.total, 0);
  const ordersCount = ordersInRange.length;
  const aov = paidOrders.length > 0 ? Math.round(revenue / paidOrders.length) : 0;

  // Sales by category (paid items)
  const categoryMap = new Map<string, number>();
  for (const item of paidItems) {
    const name = item.product?.category?.name ?? "Uncategorized";
    categoryMap.set(name, (categoryMap.get(name) ?? 0) + item.lineTotal);
  }
  const categoryRows = Array.from(categoryMap.entries()).sort((a, b) => b[1] - a[1]);
  const categoryTotal = categoryRows.reduce((s, [, v]) => s + v, 0);

  // Top products (paid items)
  const productMap = new Map<string, { name: string; imageUrl: string | null; category: string; quantity: number; revenue: number }>();
  for (const item of paidItems) {
    const key = item.productId ?? item.productName;
    const existing = productMap.get(key);
    if (existing) {
      existing.quantity += item.quantity;
      existing.revenue += item.lineTotal;
    } else {
      productMap.set(key, {
        name: item.productName,
        imageUrl: item.product?.imageUrl ?? null,
        category: item.product?.category?.name ?? "Uncategorized",
        quantity: item.quantity,
        revenue: item.lineTotal,
      });
    }
  }
  const topProducts = Array.from(productMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  const topProductsQty = Array.from(productMap.values()).sort((a, b) => b.quantity - a.quantity).slice(0, 5);

  // Sales by payment status + orders by status (all orders in range)
  const paymentMap = new Map<string, { count: number; total: number }>();
  const statusMap = new Map<string, number>();
  for (const o of ordersInRange) {
    const p = paymentMap.get(o.paymentStatus) ?? { count: 0, total: 0 };
    p.count += 1;
    p.total += o.total;
    paymentMap.set(o.paymentStatus, p);
    statusMap.set(o.status, (statusMap.get(o.status) ?? 0) + 1);
  }

  // Top customers (paid spend, grouped by name + phone)
  const customerMap = new Map<string, { name: string; phone: string; orders: number; spend: number }>();
  for (const o of paidOrders) {
    const key = `${o.customerName}|${o.phone}`;
    const existing = customerMap.get(key);
    if (existing) {
      existing.orders += 1;
      existing.spend += o.total;
    } else {
      customerMap.set(key, { name: o.customerName, phone: o.phone, orders: 1, spend: o.total });
    }
  }
  const topCustomers = Array.from(customerMap.values()).sort((a, b) => b.spend - a.spend).slice(0, 5);

  const rangeHint =
    range === "12M"
      ? "Last 12 months"
      : range === "90D"
        ? "Last 90 days"
        : range === "30D"
          ? "Last 30 days"
          : "Last 7 days";

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Insights</p>
          <h1 className="mt-2 font-serif text-4xl tracking-tight text-[#0A0A0A]">Analytics</h1>
          <p className="mt-2 text-sm text-stone-600">{rangeHint} · from {formatAdminDate(start)}. Revenue counts PAID orders only.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#e7e1d8] bg-white p-1 shadow-sm">
            {ANALYTICS_RANGES.map((r) => (
              <Link
                key={r}
                href={`/admin/analytics?range=${r}`}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${range === r ? "bg-[#0A0A0A] text-white" : "text-stone-600 hover:text-[#0A0A0A]"}`}
              >
                {r}
              </Link>
            ))}
          </div>
          {canExport ? (
            <a
              href={`/api/admin/orders/export?range=${range}`}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-[#ddd5c9] bg-white px-3 text-xs font-semibold text-stone-700 shadow-sm transition hover:border-[#C9A24B] hover:text-[#0A0A0A]"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 3v12" /><path d="m7 11 5 5 5-5" /><path d="M5 19h14" /></svg>
              Download CSV
            </a>
          ) : null}
        </div>
      </header>

      <section aria-label="Analytics summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue (PAID)" value={formatUGX(revenue)} hint={`${rangeHint.toLowerCase()} · ${paidOrders.length} paid order${paidOrders.length === 1 ? "" : "s"}`} />
        <StatCard label="Orders" value={String(ordersCount)} hint={`${rangeHint.toLowerCase()} · all payment states`} />
        <StatCard label="Avg order value" value={formatUGX(aov)} hint="Paid revenue ÷ paid orders" />
        <StatCard label="New customers" value={String(newCustomers.length)} hint={`${rangeHint.toLowerCase()} · CUSTOMER sign-ups`} />
      </section>

      <section className="min-w-0 rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
        <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">Sales</h2>
        <p className="mt-1 text-sm text-stone-500">Revenue (gold, PAID) vs orders (dashed) over time.</p>
        <div className="mt-4 min-w-0 overflow-x-auto">
          <AreaChart data={buckets} />
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <div className="min-w-0 space-y-6">
          <div className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
            <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">Sales by category</h2>
            <p className="mt-1 text-sm text-stone-500">Paid order items only.</p>
            <div className="mt-5 space-y-4">
              {categoryRows.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e7e1d8] bg-[#FAF7F2] px-4 py-6 text-center text-sm text-stone-500">No category sales in this range yet.</p>
              ) : categoryRows.map(([name, value]) => {
                const pct = categoryTotal > 0 ? Math.round((value / categoryTotal) * 100) : 0;
                return (
                  <div key={name} className="min-w-0">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate font-medium text-[#0A0A0A]">{name}</span>
                      <span className="shrink-0 whitespace-nowrap text-stone-500">{formatUGX(value)} · {pct}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#efe9df]">
                      <div className="h-full rounded-full bg-[#C9A24B]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
            <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">Sales by payment status</h2>
            <p className="mt-1 text-sm text-stone-500">All orders in range, grouped by payment status.</p>
            <div className="mt-5 space-y-3">
              {paymentMap.size === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e7e1d8] bg-[#FAF7F2] px-4 py-6 text-center text-sm text-stone-500">No orders in this range yet.</p>
              ) : Array.from(paymentMap.entries()).map(([status, { count, total }]) => (
                <div key={status} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efe9df] pb-3 last:border-0 last:pb-0">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${PAYMENT_STATUS_STYLES[status] ?? "bg-stone-100 text-stone-700"}`}>
                    <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                    {PAYMENT_STATUS_LABELS[status] ?? status}
                  </span>
                  <span className="text-sm text-stone-600">{count} order{count === 1 ? "" : "s"} · <span className="whitespace-nowrap font-medium text-[#0A0A0A]">{formatUGX(total)}</span></span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
            <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">New customers over time</h2>
            <p className="mt-1 text-sm text-stone-500">CUSTOMER sign-ups per period in range.</p>
            <div className="mt-5 space-y-2.5">
              {newCustomers.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e7e1d8] bg-[#FAF7F2] px-4 py-6 text-center text-sm text-stone-500">No new customers in this range yet.</p>
              ) : buckets.filter((b) => b.customers > 0 || buckets.length <= 12).map((b) => {
                const max = Math.max(...buckets.map((x) => x.customers), 1);
                return (
                  <div key={b.key} className="flex items-center gap-3 text-sm">
                    <span className="w-16 shrink-0 text-xs text-stone-500">{b.label}</span>
                    <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#efe9df]">
                      <div className="h-full rounded-full bg-[#C9A24B]" style={{ width: `${(b.customers / max) * 100}%` }} />
                    </div>
                    <span className="w-8 shrink-0 text-right font-medium text-[#0A0A0A]">{b.customers}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-6">
          <div className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
            <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">Orders by status</h2>
            <p className="mt-1 text-sm text-stone-500">All orders in range.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {statusMap.size === 0 ? (
                <p className="text-sm text-stone-500">No orders in this range yet.</p>
              ) : Array.from(statusMap.entries()).map(([status, count]) => (
                <span key={status} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${ORDER_STATUS_STYLES[status] ?? "bg-stone-100 text-stone-700"}`}>
                  <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                  {ORDER_STATUS_LABELS[status] ?? status} · {count}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
            <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">Top products</h2>
            <p className="mt-1 text-sm text-stone-500">By revenue from paid orders in range.</p>
            <div className="mt-5 space-y-4">
              {topProducts.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e7e1d8] bg-[#FAF7F2] px-4 py-6 text-center text-sm text-stone-500">No product sales in this range yet.</p>
              ) : topProducts.map((p, i) => (
                <div key={`${p.name}-${i}`} className="flex items-start gap-3">
                  <span className="w-4 shrink-0 pt-1 text-xs font-semibold text-stone-400">{i + 1}</span>
                  <ProductImage imageUrl={p.imageUrl} name={p.name} categoryName={p.category} className="h-10 w-10 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 break-words text-sm font-medium text-[#0A0A0A]">{p.name}</p>
                    <p className="mt-0.5 text-xs text-stone-500">{p.quantity} sold · by quantity #{topProductsQty.findIndex((t) => t.name === p.name) + 1 || "—"}</p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-xs font-medium text-[#8a6722]">{formatUGX(p.revenue)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
            <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">Top customers</h2>
            <p className="mt-1 text-sm text-stone-500">By paid spend in range.</p>
            <div className="mt-5 space-y-4">
              {topCustomers.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e7e1d8] bg-[#FAF7F2] px-4 py-6 text-center text-sm text-stone-500">No paid customer orders in this range yet.</p>
              ) : topCustomers.map((c, i) => (
                <div key={`${c.name}-${c.phone}-${i}`} className="flex items-start justify-between gap-3 border-b border-[#efe9df] pb-3 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="line-clamp-2 break-words text-sm font-medium text-[#0A0A0A]">{c.name}</p>
                    <p className="mt-0.5 truncate text-xs text-stone-500">{c.phone} · {c.orders} paid order{c.orders === 1 ? "" : "s"}</p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-sm font-medium text-[#8a6722]">{formatUGX(c.spend)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl tracking-tight text-[#0A0A0A]">Low stock</h2>
                <p className="mt-1 text-sm text-stone-500">Variants at 5 units or fewer.</p>
              </div>
              <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">{lowStock.length}{lowStock.length === 8 ? "+" : ""}</span>
            </div>
            <div className="mt-5 space-y-4">
              {lowStock.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e7e1d8] bg-[#FAF7F2] px-4 py-6 text-center text-sm text-stone-500">No low-stock variants right now.</p>
              ) : lowStock.map((variant) => {
                const pct = Math.max(6, Math.min(100, (variant.stock / 5) * 100));
                return (
                  <div key={variant.id} className="flex items-start gap-3">
                    <ProductImage imageUrl={variant.product.imageUrl} name={variant.product.name} categoryName={variant.product.category?.name} className="h-12 w-12 shrink-0 rounded-xl" />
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
          </div>
        </div>
      </section>
    </div>
  );
}
