"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

type Addr = { id:string; label:string|null; fullName:string; phone:string; city:string; area:string|null; addressLine:string; isDefault:boolean };

const input = "w-full rounded-lg border border-[#d8d0c2] bg-white px-3 py-2 text-sm text-[#0A0A0A] outline-none focus:border-[#C9A24B]";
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
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Account</p>
      <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A]">Addresses</h1>
      <p className="mt-2 text-sm text-stone-600">Save addresses for faster checkout.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <form onSubmit={save} className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-[#0A0A0A]">{editing ? "Edit address" : "Add address"}</h2>
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          <input className={input} placeholder="Label (Home, Office)" value={form.label} onChange={(e)=>setForm({...form,label:e.target.value})} />
          <input className={input} placeholder="Full name *" value={form.fullName} onChange={(e)=>setForm({...form,fullName:e.target.value})} required />
          <input className={input} placeholder="Phone *" value={form.phone} onChange={(e)=>setForm({...form,phone:e.target.value})} required />
          <input className={input} placeholder="City *" value={form.city} onChange={(e)=>setForm({...form,city:e.target.value})} required />
          <input className={input} placeholder="Area / Landmark" value={form.area} onChange={(e)=>setForm({...form,area:e.target.value})} />
          <textarea className={input} placeholder="Address line *" value={form.addressLine} onChange={(e)=>setForm({...form,addressLine:e.target.value})} required />
          <label className="flex items-center gap-2 text-sm text-stone-700"><input type="checkbox" checked={form.isDefault} onChange={(e)=>setForm({...form,isDefault:e.target.checked})} /> Set as default</label>
          <div className="flex gap-2">
            <button type="submit" className="inline-flex h-10 items-center rounded-full bg-[#0A0A0A] px-5 text-sm font-medium text-white">{editing ? "Save changes" : "Add address"}</button>
            {editing ? <button type="button" onClick={()=>{setEditing(null); setForm(empty);}} className="inline-flex h-10 items-center rounded-full border border-[#d8d0c2] px-5 text-sm font-medium text-stone-700">Cancel</button> : null}
          </div>
        </form>

        <div className="space-y-3">
          {loading ? <p className="text-sm text-stone-500">Loading...</p> : items.length === 0 ? <div className="rounded-2xl border border-[#e7e1d8] bg-white p-6 text-sm text-stone-600">No saved addresses yet.</div> : items.map((a) => (
            <div key={a.id} className="rounded-2xl border border-[#e7e1d8] bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-[#0A0A0A]">{a.label || "Address"} {a.isDefault ? <span className="ml-2 rounded-full bg-[#FBF6E8] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8a6722]">Default</span> : null}</p>
                  <p className="mt-1 text-sm text-stone-700">{a.fullName} � {a.phone}</p>
                  <p className="mt-1 text-sm text-stone-600">{a.addressLine}{a.area ? `, ${a.area}` : ""}, {a.city}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {!a.isDefault ? <button type="button" onClick={() => void makeDefault(a.id)} className="text-xs font-medium text-[#8a6722] underline">Make default</button> : null}
                <button type="button" onClick={() => startEdit(a)} className="text-xs font-medium text-stone-700 underline">Edit</button>
                <button type="button" onClick={() => void remove(a.id)} className="text-xs font-medium text-red-700 underline">Delete</button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-8 text-sm text-stone-500"><Link href="/account/wishlist" className="underline decoration-[#d8d0c2] underline-offset-4 hover:text-[#0A0A0A]">Wishlist</Link> � <Link href="/account/orders" className="underline decoration-[#d8d0c2] underline-offset-4 hover:text-[#0A0A0A]">My orders</Link></p>
    </main>
  );
}
