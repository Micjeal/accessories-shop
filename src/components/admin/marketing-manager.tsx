"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type Banner = {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  linkUrl: string | null;
  position: "HERO" | "PROMO";
  isActive: boolean;
  sortOrder: number;
  startsAt: string | null;
  endsAt: string | null;
};
type Subscriber = { id: string; email: string; isActive: boolean; createdAt: string };

const input = "w-full rounded-lg border border-[#d8d0c2] bg-white px-3 py-2 text-sm text-[#0A0A0A] outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15";
const label = "block text-xs font-medium uppercase tracking-wider text-stone-500";

function toIsoOrNull(v: string) { const t=v.trim(); if(!t) return null; const d=new Date(t); return Number.isNaN(d.getTime()) ? null : d.toISOString(); }
function toLocal(v: string | null) {
  if (!v) return ""; const d=new Date(v); if (Number.isNaN(d.getTime())) return "";
  const p=(n:number)=>String(n).padStart(2,"0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth()+1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

type BannerForm = { title: string; subtitle: string; imageUrl: string; linkUrl: string; position: "HERO" | "PROMO"; isActive: boolean; sortOrder: string; startsAt: string; endsAt: string };
const empty: BannerForm = { title:"", subtitle:"", imageUrl:"", linkUrl:"", position:"HERO", isActive:true, sortOrder:"0", startsAt:"", endsAt:"" };

export function MarketingManager({ initialBanners, initialSubscribers }: { initialBanners: Banner[]; initialSubscribers: Subscriber[] }) {
  const router = useRouter();
  const [banners, setBanners] = useState(initialBanners);
  const [subscribers, setSubscribers] = useState(initialSubscribers);
  const [form, setForm] = useState<BannerForm>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function startEdit(b: Banner) {
    setEditingId(b.id);
    setForm({ title:b.title, subtitle:b.subtitle ?? "", imageUrl:b.imageUrl ?? "", linkUrl:b.linkUrl ?? "", position:b.position, isActive:b.isActive, sortOrder:String(b.sortOrder), startsAt:toLocal(b.startsAt), endsAt:toLocal(b.endsAt) });
    setError(null); setNotice(null);
  }
  function reset() { setEditingId(null); setForm(empty); }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true); setError(null); setNotice(null);
    const payload = {
      title: form.title, subtitle: form.subtitle || null, imageUrl: form.imageUrl || null, linkUrl: form.linkUrl || null,
      position: form.position, isActive: form.isActive, sortOrder: Number(form.sortOrder || 0),
      startsAt: toIsoOrNull(form.startsAt), endsAt: toIsoOrNull(form.endsAt),
    };
    try {
      const url = editingId ? `/api/admin/banners/${editingId}` : "/api/admin/banners";
      const res = await fetch(url, { method: editingId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) { setError(data?.error ?? "Could not save banner."); return; }
      setNotice(editingId ? "Banner updated." : "Banner created.");
      reset();
      router.refresh();
      // optimistically refresh list by refetching page data next render; also update local for immediate feel
      if (data?.banner) {
        const b = data.banner as Banner;
        setBanners((prev) => {
          const next = prev.some((x) => x.id === b.id) ? prev.map((x) => x.id === b.id ? b : x) : [b, ...prev];
          return next.sort((a,b)=>a.position.localeCompare(b.position) || a.sortOrder-b.sortOrder);
        });
      }
    } catch { setError("Network error."); } finally { setPending(false); }
  }

  async function removeBanner(id: string) {
    if (!window.confirm("Delete this banner?")) return;
    setError(null); setNotice(null);
    const res = await fetch(`/api/admin/banners/${id}`, { method: "DELETE" });
    const data: any = await res.json().catch(() => null);
    if (!res.ok) { setError(data?.error ?? "Could not delete banner."); return; }
    setBanners((prev) => prev.filter((b) => b.id !== id));
    if (editingId === id) reset();
    router.refresh();
  }

  async function toggleBanner(b: Banner) {
    const res = await fetch(`/api/admin/banners/${b.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...b, isActive: !b.isActive }) });
    const data: any = await res.json().catch(() => null);
    if (!res.ok) { setError(data?.error ?? "Could not update banner."); return; }
    setBanners((prev) => prev.map((x) => x.id === b.id ? data.banner : x));
    router.refresh();
  }

  async function toggleSubscriber(s: Subscriber) {
    const res = await fetch(`/api/admin/subscribers/${s.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: !s.isActive }) });
    const data: any = await res.json().catch(() => null);
    if (!res.ok) { setError(data?.error ?? "Could not update subscriber."); return; }
    setSubscribers((prev) => prev.map((x) => x.id === s.id ? { ...x, isActive: data.subscriber.isActive } : x));
  }

  return (
    <div className="space-y-8">
      {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {notice ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div> : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-[#0A0A0A]">{editingId ? "Edit banner" : "Create banner"}</h2>
          <p className="mt-1 text-xs text-stone-500">HERO banners appear in the home hero. PROMO banners appear in the promo section. Only internal link paths (`/...`) are allowed.</p>
          <form onSubmit={save} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className={label}>Title *</label><input className={`${input} mt-1.5`} value={form.title} onChange={(e)=>setForm({...form,title:e.target.value})} required maxLength={120} /></div>
            <div className="sm:col-span-2"><label className={label}>Subtitle</label><input className={`${input} mt-1.5`} value={form.subtitle} onChange={(e)=>setForm({...form,subtitle:e.target.value})} maxLength={200} /></div>
            <div><label className={label}>Position *</label><select className={`${input} mt-1.5`} value={form.position} onChange={(e)=>setForm({...form,position:e.target.value as "HERO"|"PROMO"})}><option value="HERO">HERO</option><option value="PROMO">PROMO</option></select></div>
            <div><label className={label}>Sort order</label><input type="number" className={`${input} mt-1.5`} value={form.sortOrder} onChange={(e)=>setForm({...form,sortOrder:e.target.value})} /></div>
            <div><label className={label}>Image URL</label><input className={`${input} mt-1.5`} value={form.imageUrl} onChange={(e)=>setForm({...form,imageUrl:e.target.value})} placeholder="https://... or /image.jpg" /></div>
            <div><label className={label}>Link URL (internal only)</label><input className={`${input} mt-1.5`} value={form.linkUrl} onChange={(e)=>setForm({...form,linkUrl:e.target.value})} placeholder="/search" /></div>
            <div><label className={label}>Starts at</label><input type="datetime-local" className={`${input} mt-1.5`} value={form.startsAt} onChange={(e)=>setForm({...form,startsAt:e.target.value})} /></div>
            <div><label className={label}>Ends at</label><input type="datetime-local" className={`${input} mt-1.5`} value={form.endsAt} onChange={(e)=>setForm({...form,endsAt:e.target.value})} /></div>
            <label className="flex items-center gap-2 text-sm text-stone-700 sm:col-span-2"><input type="checkbox" checked={form.isActive} onChange={(e)=>setForm({...form,isActive:e.target.checked})} /> Active</label>
            <div className="flex gap-3 sm:col-span-2">
              <button type="submit" disabled={pending} className="inline-flex h-10 items-center rounded-full bg-[#0A0A0A] px-5 text-sm font-semibold text-white hover:bg-[#2a2520] disabled:bg-stone-300">{pending?"Saving...":editingId?"Save banner":"Create banner"}</button>
              {editingId ? <button type="button" onClick={reset} className="inline-flex h-10 items-center rounded-full border border-[#d8d0c2] px-5 text-sm font-medium">Cancel</button> : null}
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-[#0A0A0A]">Preview</h2>
          <p className="mt-1 text-xs text-stone-500">Simple live preview of the banner content.</p>
          <div className="mt-4 overflow-hidden rounded-2xl border border-[#e7e1d8] bg-[#F3EDE3]">
            {form.imageUrl ? <img src={form.imageUrl} alt="" className="h-40 w-full object-cover" /> : <div className="h-40 bg-[linear-gradient(135deg,_#d9d0bf,_#b9ad98)]" />}
            <div className="p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8a6722]">{form.position}</p>
              <p className="mt-2 font-serif text-2xl text-[#0A0A0A]">{form.title || "Banner title"}</p>
              {form.subtitle ? <p className="mt-2 text-sm text-stone-600">{form.subtitle}</p> : null}
              {form.linkUrl ? <p className="mt-3 text-xs text-stone-500">Link: <span className="font-mono">{form.linkUrl}</span></p> : null}
            </div>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-[#0A0A0A]">Banners</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-[#e7e1d8] text-sm">
            <thead className="bg-[#FAF7F2] text-left text-xs uppercase tracking-wider text-stone-500"><tr><th className="px-3 py-2">Title</th><th className="px-3 py-2">Position</th><th className="px-3 py-2">Order</th><th className="px-3 py-2">Active</th><th className="px-3 py-2">Window</th><th className="px-3 py-2">Actions</th></tr></thead>
            <tbody className="divide-y divide-[#efe9df]">
              {banners.length === 0 ? <tr><td colSpan={6} className="px-3 py-8 text-center text-stone-500">No banners yet. The storefront will use the built-in hero fallback.</td></tr> : banners.map((b) => (
                <tr key={b.id}>
                  <td className="px-3 py-3"><p className="font-medium text-[#0A0A0A]">{b.title}</p>{b.subtitle ? <p className="mt-1 text-xs text-stone-500">{b.subtitle}</p> : null}</td>
                  <td className="px-3 py-3">{b.position}</td>
                  <td className="px-3 py-3">{b.sortOrder}</td>
                  <td className="px-3 py-3">{b.isActive ? <span className="text-emerald-700">Active</span> : <span className="text-stone-500">Inactive</span>}</td>
                  <td className="px-3 py-3 text-xs text-stone-500">{b.startsAt ? new Date(b.startsAt).toLocaleString() : "—"} → {b.endsAt ? new Date(b.endsAt).toLocaleString() : "—"}</td>
                  <td className="px-3 py-3"><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>startEdit(b)} className="rounded-lg border border-[#d8d0c2] px-2.5 py-1.5 text-xs">Edit</button><button type="button" onClick={()=>toggleBanner(b)} className="rounded-lg border border-[#d8d0c2] px-2.5 py-1.5 text-xs">{b.isActive?"Deactivate":"Activate"}</button><button type="button" onClick={()=>removeBanner(b.id)} className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">Delete</button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0A0A0A]">Newsletter subscribers</h2>
            <p className="mt-1 text-xs text-stone-500">{subscribers.length} subscriber{subscribers.length === 1 ? "" : "s"}.</p>
          </div>
          <a href="/api/admin/subscribers?format=csv" className="inline-flex h-9 items-center rounded-lg border border-[#d8d0c2] px-3 text-sm font-medium text-[#0A0A0A] hover:border-[#0A0A0A]">Export CSV</a>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-[#e7e1d8] text-sm">
            <thead className="bg-[#FAF7F2] text-left text-xs uppercase tracking-wider text-stone-500"><tr><th className="px-3 py-2">Email</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Created</th><th className="px-3 py-2">Action</th></tr></thead>
            <tbody className="divide-y divide-[#efe9df]">
              {subscribers.length === 0 ? <tr><td colSpan={4} className="px-3 py-8 text-center text-stone-500">No subscribers yet.</td></tr> : subscribers.map((s) => (
                <tr key={s.id}>
                  <td className="px-3 py-3 font-medium text-[#0A0A0A]">{s.email}</td>
                  <td className="px-3 py-3">{s.isActive ? <span className="text-emerald-700">Active</span> : <span className="text-stone-500">Inactive</span>}</td>
                  <td className="px-3 py-3 text-xs text-stone-500">{new Date(s.createdAt).toLocaleString()}</td>
                  <td className="px-3 py-3"><button type="button" onClick={() => toggleSubscriber(s)} className="rounded-lg border border-[#d8d0c2] px-2.5 py-1.5 text-xs">{s.isActive ? "Deactivate" : "Reactivate"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
