"use client";

import { useEffect, useState } from "react";

type N = { id: string; type: string; title: string; body: string | null; href: string | null; isRead: boolean; createdAt: string };

export default function AdminNotificationsPage() {
  const [items, setItems] = useState<N[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/notifications", { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && Array.isArray(data?.items)) setItems(data.items);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function markAll() {
    await fetch("/api/admin/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ markAllRead: true }) });
    await load();
  }

  async function markOne(id: string) {
    await fetch("/api/admin/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    await load();
  }

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8a6722]">Admin</p>
          <h1 className="mt-2 font-serif text-4xl tracking-tight text-[#0A0A0A]">Notifications</h1>
          <p className="mt-2 text-sm text-stone-600">System and store alerts.</p>
        </div>
        <button type="button" onClick={() => void markAll()} className="rounded-xl border border-[#ddd5c9] bg-white px-4 py-2 text-sm font-medium text-stone-700">Mark all read</button>
      </header>
      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <div className="space-y-3">
          {loading ? <p className="text-sm text-stone-500">Loading...</p> : items.length === 0 ? <p className="text-sm text-stone-500">No notifications yet.</p> : items.map((n) => (
            <div key={n.id} className={`rounded-xl border p-4 ${n.isRead ? "border-[#ece7de] bg-white" : "border-[#e6d8a8] bg-[#fffaf0]"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-[#0A0A0A]">{n.title}</p>
                  {n.body ? <p className="mt-1 text-sm text-stone-600">{n.body}</p> : null}
                  <p className="mt-2 text-xs text-stone-500">{n.type} · {new Date(n.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex gap-2">
                  {n.href ? <a href={n.href} className="rounded-lg border border-[#d8d0c2] px-3 py-1.5 text-xs">Open</a> : null}
                  {!n.isRead ? <button type="button" onClick={() => void markOne(n.id)} className="rounded-lg border border-[#d8d0c2] px-3 py-1.5 text-xs">Mark read</button> : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
