"use client";

import { useEffect, useState } from "react";

type Note = { id: string; note: string; createdAt: string; author?: { name: string | null; email: string } | null };

export function OrderNotes({ orderId }: { orderId: string }) {
  const [items, setItems] = useState<Note[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch(`/api/admin/orders/${orderId}/notes`, { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && Array.isArray(data?.items)) setItems(data.items);
  }
  useEffect(() => { void load(); }, [orderId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setBusy(true); setError(null);
    const res = await fetch(`/api/admin/orders/${orderId}/notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note }) });
    const data = await res.json().catch(() => null);
    if (!res.ok) setError(data?.error || "Could not add note.");
    else { setNote(""); await load(); }
    setBusy(false);
  }

  return (
    <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-[#0A0A0A]">Internal order notes</h2>
      <form onSubmit={submit} className="mt-4 flex gap-3">
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for staff..." className="h-10 min-w-0 flex-1 rounded-xl border border-[#ddd5c9] px-3 text-sm" />
        <button type="submit" disabled={busy} className="h-10 rounded-xl bg-[#0A0A0A] px-4 text-sm font-medium text-white disabled:opacity-60">{busy ? "Saving..." : "Add note"}</button>
      </form>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      <div className="mt-4 space-y-3">
        {items.length === 0 ? <p className="text-sm text-stone-500">No notes yet.</p> : items.map((n) => (
          <div key={n.id} className="rounded-xl border border-[#efeae1] bg-[#faf8f3] p-3">
            <p className="text-sm text-stone-800 whitespace-pre-wrap">{n.note}</p>
            <p className="mt-1 text-xs text-stone-500">{n.author?.name || n.author?.email || "Staff"} · {new Date(n.createdAt).toLocaleString()}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
