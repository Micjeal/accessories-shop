"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

type Addr = { id:string; label:string|null; fullName:string; phone:string; city:string; area:string|null; addressLine:string; isDefault:boolean };

const input = "h-12 w-full rounded-xl border border-[#D9D1C2] bg-white px-4 text-sm text-[#0D0C0A] outline-none transition placeholder:text-stone-400 focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/10";
const empty = { label:"", fullName:"", phone:"", city:"", area:"", addressLine:"", isDefault:false };

export default function AddressesPage() {
  const [items, setItems] = useState<Addr[]>([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/account/addresses");
    if (res.status === 401) { window.location.href = "/login?next=/account/addresses"; return; }
    const data:any = await res.json().catch(()=>null);
    setItems(data?.items ?? []);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    const url = editing ? `/api/account/addresses/${editing}` : "/api/account/addresses";
    const method = editing ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "Content-Type":"application/json" }, body: JSON.stringify(form) });
    const data:any = await res.json().catch(()=>null);
    if (!res.ok) { setError(data?.error || "Could not save address."); return; }
    setForm(empty); setEditing(null); await load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this address?")) return;
    await fetch(`/api/account/addresses/${id}`, { method:"DELETE" });
    await load();
  }

  async function makeDefault(id: string) {
    await fetch(`/api/account/addresses/${id}`, { method:"PATCH", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ isDefault:true }) });
    await load();
  }

  function startEdit(a: Addr) {
    setEditing(a.id);
    setForm({ label:a.label||"", fullName:a.fullName, phone:a.phone, city:a.city, area:a.area||"", addressLine:a.addressLine, isDefault:a.isDefault });
    setError(null);
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  }

  return (
    <div>
      <header className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">My account</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A] sm:text-5xl">Addresses</h1>
        <p className="mt-2 text-sm text-stone-600">Save delivery addresses for faster checkout in Kampala and beyond.</p>
      </header>

      {/* Saved addresses first */}
      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-medium text-[#0D0C0A]">Saved addresses</h2>
          <span className="text-sm text-stone-500">{items.length} {items.length === 1 ? "address" : "addresses"}</span>
        </div>

        {loading ? (
          <div className="rounded-[20px] border border-[#E8E2D5] bg-white p-8 text-sm text-stone-500">Loading addresses...</div>
        ) : items.length === 0 ? (
          <div className="rounded-[20px] border border-dashed border-[#D9D1C2] bg-white p-8 text-center">
            <p className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">No saved addresses yet</p>
            <p className="mt-2 text-sm text-stone-600">Add your first address below to speed up checkout.</p>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {items.map((a) => (
              <article key={a.id} className="rounded-[20px] border border-[#E8E2D5] bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3EFE3] text-[#8B7332]">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10Z"/><circle cx="12" cy="11" r="2.5"/></svg>
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-[#0D0C0A]">{a.label || "Address"}</p>
                        {a.isDefault ? <span className="inline-flex rounded-full bg-[#F3EFE3] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8B7332]">Default</span> : null}
                      </div>
                      <p className="mt-2 text-sm font-medium text-stone-800">{a.fullName}</p>
                      <p className="mt-1 text-sm text-stone-600">{a.phone}</p>
                    </div>
                  </div>
                </div>
                <div className="mt-4 border-t border-[#E8E2D5] pt-4">
                  <p className="text-sm leading-6 text-stone-700">{a.addressLine}{a.area ? `, ${a.area}` : ""}</p>
                  <p className="mt-1 text-sm text-stone-500">{a.city}, Uganda</p>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
                  {!a.isDefault ? (
                    <button type="button" onClick={() => void makeDefault(a.id)} className="font-medium text-[#8B7332] underline decoration-[#d8caa8] underline-offset-4 hover:text-[#6f5a24]">Set as default</button>
                  ) : <span className="text-xs text-stone-500">Used at checkout by default</span>}
                  <button type="button" onClick={() => startEdit(a)} className="inline-flex items-center gap-1.5 font-medium text-stone-700 transition hover:text-[#0D0C0A]">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z"/></svg>
                    Edit
                  </button>
                  <button type="button" onClick={() => void remove(a.id)} className="inline-flex items-center gap-1.5 font-medium text-red-700 transition hover:text-red-800">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M7 6l1 14h8l1-14"/><path d="M10 11v5M14 11v5"/></svg>
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Add/edit form below */}
      <section className="mt-8 rounded-[20px] border border-[#E8E2D5] bg-white p-6 shadow-sm sm:p-7">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">{editing ? "Edit address" : "New address"}</p>
          <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-2xl font-medium text-[#0D0C0A]">{editing ? "Update address" : "Add a new address"}</h2>
          <p className="mt-2 text-sm text-stone-600">Use a clear landmark to help delivery in Kampala.</p>
        </div>

        {error ? <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

        <form onSubmit={save} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-stone-800">Full name <span className="text-[#8B7332]">*</span></span>
              <input className={input} placeholder="Recipient name" value={form.fullName} onChange={(e)=>setForm({...form,fullName:e.target.value})} required />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-stone-800">Phone number <span className="text-[#8B7332]">*</span></span>
              <input className={input} placeholder="+256 7XX XXX XXX" value={form.phone} onChange={(e)=>setForm({...form,phone:e.target.value})} required />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-stone-800">City <span className="text-[#8B7332]">*</span></span>
              <input className={input} placeholder="Kampala" value={form.city} onChange={(e)=>setForm({...form,city:e.target.value})} required />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-stone-800">Area / Landmark</span>
              <input className={input} placeholder="e.g. Ntinda, near Total" value={form.area} onChange={(e)=>setForm({...form,area:e.target.value})} />
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-stone-800">Address line <span className="text-[#8B7332]">*</span></span>
            <textarea className={`${input} min-h-[96px] py-3`} placeholder="Street, building, floor, or delivery note" value={form.addressLine} onChange={(e)=>setForm({...form,addressLine:e.target.value})} required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-stone-800">Label <span className="font-normal text-stone-500">(optional)</span></span>
            <input className={input} placeholder="Home, Office" value={form.label} onChange={(e)=>setForm({...form,label:e.target.value})} />
          </label>
          <label className="flex items-center gap-3 text-sm text-stone-700">
            <input type="checkbox" checked={form.isDefault} onChange={(e)=>setForm({...form,isDefault:e.target.checked})} className="h-4 w-4 rounded border-[#D9D1C2] accent-[#8B7332]" />
            Set as default address
          </label>
          <div className="flex flex-wrap gap-3 pt-2">
            <button type="submit" className="inline-flex h-12 items-center rounded-full bg-[#0D0C0A] px-7 text-sm font-medium text-white transition hover:bg-[#2a2520]">{editing ? "Save changes" : "Add address"}</button>
            {editing ? <button type="button" onClick={()=>{setEditing(null); setForm(empty); setError(null);}} className="inline-flex h-12 items-center rounded-full border border-[#D9D1C2] px-7 text-sm font-medium text-stone-700 transition hover:border-[#8B7332]/40">Cancel</button> : null}
          </div>
        </form>
      </section>

      <p className="mt-6 text-sm text-stone-500">
        <Link href="/account/orders" className="font-medium text-[#8B7332] underline decoration-[#d8caa8] underline-offset-4">View my orders</Link>
      </p>
    </div>
  );
}
