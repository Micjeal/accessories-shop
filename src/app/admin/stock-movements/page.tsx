"use client";

import { useEffect, useState } from "react";

type Move = { id: string; delta: number; reason: string; note: string | null; createdAt: string; variant?: { sku: string | null; color: string; size: string; product?: { name: string } }; actor?: { name: string | null; email: string } | null };

export default function StockMovementsPage() {
  const [items, setItems] = useState<Move[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ variantId: "", delta: "", reason: "Manual adjustment", note: "" });
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/stock-movements", { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && Array.isArray(data?.items)) setItems(data.items);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const res = await fetch("/api/admin/stock-movements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ variantId: form.variantId.trim(), delta: Number(form.delta), reason: form.reason, note: form.note }) });
    const data = await res.json().catch(() => null);
    if (!res.ok) setError(data?.error || "Could not save movement.");
    else { setForm({ variantId: "", delta: "", reason: "Manual adjustment", note: "" }); await load(); }
    setBusy(false);
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8a6722]">Admin</p>
        <h1 className="mt-2 font-serif text-4xl tracking-tight text-[#0A0A0A]">Stock movements</h1>
        <p className="mt-2 text-sm text-stone-600">Manual and recorded stock adjustments.</p>
      </header>
      {error ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-[#0A0A0A]">Record adjustment</h2>
        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block"><span className="mb-1 block text-xs font-medium uppercase tracking-wider text-stone-500">Variant ID</span><input value={form.variantId} onChange={(e)=>setForm(f=>({...f,variantId:e.target.value}))} className="h-10 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" required /></label>
          <label className="block"><span className="mb-1 block text-xs font-medium uppercase tracking-wider text-stone-500">Delta (+/-)</span><input type="number" value={form.delta} onChange={(e)=>setForm(f=>({...f,delta:e.target.value}))} className="h-10 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" required /></label>
          <label className="block"><span className="mb-1 block text-xs font-medium uppercase tracking-wider text-stone-500">Reason</span><input value={form.reason} onChange={(e)=>setForm(f=>({...f,reason:e.target.value}))} className="h-10 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" required /></label>
          <label className="block"><span className="mb-1 block text-xs font-medium uppercase tracking-wider text-stone-500">Note</span><input value={form.note} onChange={(e)=>setForm(f=>({...f,note:e.target.value}))} className="h-10 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" /></label>
          <div className="sm:col-span-2 lg:col-span-4"><button type="submit" disabled={busy} className="h-10 rounded-xl bg-[#0A0A0A] px-4 text-sm font-medium text-white disabled:opacity-60">{busy?"Saving...":"Save adjustment"}</button></div>
        </form>
      </section>
      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead><tr className="border-b border-[#ece7de] text-left text-xs uppercase tracking-[0.14em] text-stone-500"><th className="py-2 pr-4">When</th><th className="py-2 pr-4">Product</th><th className="py-2 pr-4">Variant</th><th className="py-2 pr-4">Delta</th><th className="py-2 pr-4">Reason</th><th className="py-2 pr-4">Actor</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={6} className="py-4 text-stone-500">Loading...</td></tr> : items.length === 0 ? <tr><td colSpan={6} className="py-4 text-stone-500">No stock movements yet.</td></tr> : items.map((m) => (
                <tr key={m.id} className="border-b border-[#f1ece4]">
                  <td className="py-3 pr-4 text-stone-600">{new Date(m.createdAt).toLocaleString()}</td>
                  <td className="py-3 pr-4 text-[#0A0A0A]">{m.variant?.product?.name || "-"}</td>
                  <td className="py-3 pr-4 text-stone-600">{m.variant ? `${m.variant.color} / ${m.variant.size}` : "-"}</td>
                  <td className={`py-3 pr-4 font-medium ${m.delta > 0 ? "text-emerald-700" : "text-red-700"}`}>{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
                  <td className="py-3 pr-4 text-stone-700">{m.reason}{m.note ? ` — ${m.note}` : ""}</td>
                  <td className="py-3 pr-4 text-stone-500">{m.actor?.name || m.actor?.email || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
