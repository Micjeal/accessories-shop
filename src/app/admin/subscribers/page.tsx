"use client";

import { useEffect, useState } from "react";

type Sub = { id: string; email: string; isActive: boolean; createdAt: string };

export default function AdminSubscribersPage() {
  const [items, setItems] = useState<Sub[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/subscribers", { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && Array.isArray(data?.items)) setItems(data.items);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function toggle(id: string, isActive: boolean) {
    await fetch(`/api/admin/subscribers/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive }) });
    await load();
  }

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8a6722]">Admin</p>
          <h1 className="mt-2 font-serif text-4xl tracking-tight text-[#0A0A0A]">Newsletter subscribers</h1>
          <p className="mt-2 text-sm text-stone-600">Subscribers captured from the storefront.</p>
        </div>
        <a href="/api/admin/subscribers/export" className="rounded-xl border border-[#ddd5c9] bg-white px-4 py-2 text-sm font-medium text-stone-700">Export CSV</a>
      </header>
      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead><tr className="border-b border-[#ece7de] text-left text-xs uppercase tracking-[0.14em] text-stone-500"><th className="py-2 pr-4">Email</th><th className="py-2 pr-4">Status</th><th className="py-2 pr-4">Joined</th><th className="py-2 pr-4">Action</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={4} className="py-4 text-stone-500">Loading...</td></tr> : items.length === 0 ? <tr><td colSpan={4} className="py-4 text-stone-500">No subscribers yet.</td></tr> : items.map((s) => (
                <tr key={s.id} className="border-b border-[#f1ece4]">
                  <td className="py-3 pr-4 text-[#0A0A0A]">{s.email}</td>
                  <td className="py-3 pr-4">{s.isActive ? "Active" : "Inactive"}</td>
                  <td className="py-3 pr-4 text-stone-600">{new Date(s.createdAt).toLocaleDateString()}</td>
                  <td className="py-3 pr-4"><button type="button" onClick={()=>void toggle(s.id, !s.isActive)} className="rounded-lg border border-[#d8d0c2] px-3 py-1.5 text-xs">{s.isActive ? "Deactivate" : "Activate"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
