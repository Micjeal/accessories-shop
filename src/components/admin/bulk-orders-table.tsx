"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatUGX } from "@/lib/format";
import { formatAdminDateTime, shortOrderId } from "@/lib/admin";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_STYLES,
  type OrderStatusValue,
} from "@/lib/order-status";

type OrderRow = {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  total: number;
  status: OrderStatusValue;
  paymentStatus: string;
  createdAt: string | Date;
};

export function BulkOrdersTable({ orders, canUpdate }: { orders: OrderRow[]; canUpdate: boolean }) {
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState<OrderStatusValue>("CONFIRMED");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const ids = useMemo(() => orders.filter((o) => selected[o.id]).map((o) => o.id), [orders, selected]);
  const allSelected = orders.length > 0 && ids.length === orders.length;

  async function runBulk() {
    if (ids.length === 0) return;
    setBusy(true); setResult(null);
    try {
      const res = await fetch("/api/admin/orders/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderIds: ids, status }) });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) { setResult(data?.error || "Bulk update failed."); return; }
      const lines = (data.results || []).map((r: any) => `${shortOrderId(r.id)}: ${r.ok ? "ok" : r.error}`);
      setResult(`Updated ${data.okCount}/${data.results?.length ?? 0}. ${data.failCount ? "Failures: " + lines.filter((l:string)=>!l.includes(": ok")).join(" | ") : ""}`);
      setTimeout(() => window.location.reload(), 800);
    } finally { setBusy(false); }
  }

  return (
    <div>
      {canUpdate ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[#e7e1d8] bg-white p-3 shadow-sm">
          <span className="text-xs font-medium uppercase tracking-wider text-stone-500">Bulk action</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatusValue)} className="h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm text-[#0A0A0A]">
            {ORDER_STATUSES.map((v) => <option key={v} value={v}>{ORDER_STATUS_LABELS[v] ?? v}</option>)}
          </select>
          <button type="button" disabled={busy || ids.length === 0} onClick={() => void runBulk()} className="inline-flex h-10 items-center justify-center rounded-lg bg-[#0A0A0A] px-4 text-sm font-medium text-white disabled:opacity-50">
            {busy ? "Updating..." : `Apply to ${ids.length} selected`}
          </button>
          {result ? <p className="text-xs text-stone-600">{result}</p> : null}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#e7e1d8] text-sm">
            <thead className="bg-[#FAF7F2] text-left text-xs uppercase tracking-wider text-stone-500">
              <tr>
                {canUpdate ? <th className="px-4 py-3 font-medium"><input type="checkbox" aria-label="Select all orders" checked={allSelected} onChange={(e) => { const v = e.target.checked; const next: Record<string, boolean> = {}; for (const o of orders) next[o.id] = v; setSelected(next); }} /></th> : null}
                <th className="px-4 py-3 font-medium">Order</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Payment</th>
                <th className="px-4 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe9df]">
              {orders.map((order) => (
                <tr key={order.id} data-order-id={order.id} className="hover:bg-[#FAF7F2]">
                  {canUpdate ? <td className="px-4 py-3"><input type="checkbox" aria-label={`Select order ${order.orderNumber}`} checked={!!selected[order.id]} onChange={(e) => setSelected((p) => ({ ...p, [order.id]: e.target.checked }))} /></td> : null}
                  <td className="px-4 py-3">
                    <Link href={`/admin/orders/${order.id}`} title={order.id} className="font-mono text-xs font-semibold text-[#8a6722] hover:underline">#{shortOrderId(order.id)}</Link>
                    <p className="mt-0.5 font-mono text-[11px] text-stone-400">{order.orderNumber}</p>
                  </td>
                  <td className="px-4 py-3 font-medium text-[#0A0A0A]">{order.customerName}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-stone-600">{order.phone}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-[#0A0A0A]">{formatUGX(order.total)}</td>
                  <td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${ORDER_STATUS_STYLES[order.status] ?? "bg-stone-100 text-stone-700"}`}>{ORDER_STATUS_LABELS[order.status] ?? order.status}</span></td>
                  <td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${PAYMENT_STATUS_STYLES[order.paymentStatus as any] ?? "bg-stone-100 text-stone-700"}`}>{PAYMENT_STATUS_LABELS[order.paymentStatus as any] ?? order.paymentStatus}</span></td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-500">{formatAdminDateTime(new Date(order.createdAt))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
