"use client";

import { useEffect, useState } from "react";
import { CsvTools } from "@/components/admin/csv-tools";

type Cat = { id: string; name: string; slug: string; description: string | null; imageUrl: string | null; sortOrder?: number; _count?: { products: number } };

export default function AdminCategoriesPage() {
  const [items, setItems] = useState<Cat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", slug: "", description: "", imageUrl: "" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/categories", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (!res.ok) setError(data?.error || "Could not load categories.");
    else setItems(Array.isArray(data?.items) ? data.items : []);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setMessage(null);
    const url = editingId ? `/api/admin/categories/${editingId}` : "/api/admin/categories";
    const method = editingId ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const data = await res.json().catch(() => null);
    if (!res.ok) { setError(data?.error || "Could not save category."); setBusy(false); return; }
    setMessage(editingId ? "Category updated." : "Category created.");
    setForm({ name: "", slug: "", description: "", imageUrl: "" });
    setEditingId(null);
    await load();
    setBusy(false);
  }

  async function remove(id: string) {
    if (!confirm("Delete this category?")) return;
    setError(null); setMessage(null);
    const res = await fetch(`/api/admin/categories/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => null);
    if (!res.ok) { setError(data?.error || "Could not delete category."); return; }
    setMessage("Category deleted.");
    await load();
  }

  async function move(id: string, dir: -1 | 1) {
    const index = items.findIndex((c) => c.id === id);
    const j = index + dir;
    if (index < 0 || j < 0 || j >= items.length) return;
    const next = [...items];
    [next[index], next[j]] = [next[j], next[index]];
    setItems(next);
    setError(null); setMessage(null);
    const res = await fetch("/api/admin/categories/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: next.map((c) => c.id) }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setError(data?.error || "Could not save order.");
      await load();
      return;
    }
    setMessage("Category order saved.");
  }

  function startEdit(c: Cat) {
    setEditingId(c.id);
    setForm({ name: c.name, slug: c.slug, description: c.description || "", imageUrl: c.imageUrl || "" });
    setMessage(null); setError(null);
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8a6722]">Admin</p>
        <h1 className="mt-2 font-serif text-4xl tracking-tight text-[#0A0A0A]">Categories</h1>
        <p className="mt-2 text-sm text-stone-600">Create and manage storefront categories.</p>
      </header>

      {error ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {message ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p> : null}

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-[#0A0A0A]">{editingId ? "Edit category" : "Add category"}</h2>
        <form onSubmit={save} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">Name</span><input value={form.name} onChange={(e)=>setForm(f=>({...f,name:e.target.value}))} className="h-11 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" required /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">Slug (optional)</span><input value={form.slug} onChange={(e)=>setForm(f=>({...f,slug:e.target.value}))} className="h-11 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" placeholder="auto-from-name" /></label>
          <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-medium text-stone-700">Description</span><textarea value={form.description} onChange={(e)=>setForm(f=>({...f,description:e.target.value}))} className="min-h-24 w-full rounded-xl border border-[#ddd5c9] px-3 py-2 text-sm" /></label>
          <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-medium text-stone-700">Image URL (optional)</span><input value={form.imageUrl} onChange={(e)=>setForm(f=>({...f,imageUrl:e.target.value}))} className="h-11 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" /></label>
          <div className="flex gap-3 sm:col-span-2">
            <button type="submit" disabled={busy} className="h-11 rounded-xl bg-[#0A0A0A] px-5 text-sm font-medium text-white disabled:opacity-60">{busy ? "Saving..." : editingId ? "Update category" : "Create category"}</button>
            {editingId ? <button type="button" onClick={()=>{ setEditingId(null); setForm({name:"",slug:"",description:"",imageUrl:""}); }} className="h-11 rounded-xl border border-[#d8d0c2] px-5 text-sm">Cancel</button> : null}
          </div>
        </form>
      </section>

      <CsvTools kind="categories" />

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-[#0A0A0A]">All categories</h2>
        {loading ? <p className="mt-4 text-sm text-stone-500">Loading...</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead><tr className="border-b border-[#ece7de] text-left text-xs uppercase tracking-[0.14em] text-stone-500"><th className="py-2 pr-4">Order</th><th className="py-2 pr-4">Name</th><th className="py-2 pr-4">Slug</th><th className="py-2 pr-4">Products</th><th className="py-2 pr-4">Actions</th></tr></thead>
              <tbody>
                {items.map((c, index) => (
                  <tr key={c.id} className="border-b border-[#f1ece4]">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-1">
                        <button type="button" disabled={index === 0} onClick={() => void move(c.id, -1)} className="rounded-md border border-[#d8d0c2] px-2 py-1 text-xs disabled:opacity-40" title="Move up">↑</button>
                        <button type="button" disabled={index === items.length - 1} onClick={() => void move(c.id, 1)} className="rounded-md border border-[#d8d0c2] px-2 py-1 text-xs disabled:opacity-40" title="Move down">↓</button>
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-medium text-[#0A0A0A]">{c.name}</td>
                    <td className="py-3 pr-4 text-stone-600">{c.slug}</td>
                    <td className="py-3 pr-4 text-stone-600">{c._count?.products ?? 0}</td>
                    <td className="py-3 pr-4">
                      <div className="flex gap-2">
                        <button type="button" onClick={()=>startEdit(c)} className="rounded-lg border border-[#d8d0c2] px-3 py-1.5 text-xs">Edit</button>
                        <button type="button" onClick={()=>void remove(c.id)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-700">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 ? <tr><td colSpan={5} className="py-4 text-stone-500">No categories found.</td></tr> : null}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
