"use client";

import { useEffect, useState } from "react";

type Ret = { id: string; orderId: string; reason: string; details: string | null; status: string; adminNote: string | null; createdAt: string; order?: { orderNumber: string; customerName: string }; user?: { name: string | null; email: string } | null };

export default function AdminReturnsPage() {
  const [items, setItems] = useState<Ret[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/returns", { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && Array.isArray(data?.items)) setItems(data.items);
    else setItems([]);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function update(id: string, status: string) {
    const adminNote = prompt("Admin note (optional):") ?? "";
    setBusyId(id);
    const res = await fetch(`/api/admin/returns/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, adminNote }) });
    const data = await res.json().catch(() => null);
    if (!res.ok) setError(data?.error || "Could not update.");
    else await load();
    setBusyId(null);
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8a6722]">Admin</p>
        <h1 className="mt-2 font-serif text-4xl tracking-tight text-[#0A0A0A]">Returns / Requests</h1>
        <p className="mt-2 text-sm text-stone-600">Customer return and after-sales requests.</p>
      </header>
      {error ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <div className="space-y-3">
          {loading ? <p className="text-sm text-stone-500">Loading...</p> : items.length === 0 ? <p className="text-sm text-stone-500">No return requests yet.</p> : items.map((r) => (
            <article key={r.id} className="rounded-xl border border-[#ece7de] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-[#0A0A0A]">Order {r.order?.orderNumber || r.orderId}</p>
                  <p className="mt-1 text-xs text-stone-500">{r.user?.name || r.order?.customerName || "Customer"} · {new Date(r.createdAt).toLocaleString()} · {r.status}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {["APPROVED","REJECTED","REFUNDED","CLOSED"].map((s) => (
                    <button key={s} type="button" disabled={busyId===r.id} onClick={()=>void update(r.id, s)} className="rounded-lg border border-[#d8d0c2] px-2.5 py-1.5 text-xs text-stone-700 disabled:opacity-50">{s}</button>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-sm text-stone-700"><span className="font-medium">Reason:</span> {r.reason}</p>
              {r.details ? <p className="mt-1 text-sm text-stone-600">{r.details}</p> : null}
              {r.adminNote ? <p className="mt-2 text-sm text-stone-600"><span className="font-medium">Admin note:</span> {r.adminNote}</p> : null}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
