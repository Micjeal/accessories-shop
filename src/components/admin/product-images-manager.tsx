"use client";
import { useState } from "react";

type Img = { id: string; url: string; isPrimary: boolean; sortOrder: number };

export function ProductImagesManager({ productId, initialImages }: { productId: string; initialImages: Img[] }) {
  const [images, setImages] = useState<Img[]>([...initialImages].sort((a,b)=>Number(b.isPrimary)-Number(a.isPrimary)||a.sortOrder-b.sortOrder));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [mediaUrls, setMediaUrls] = useState<string[] | null>(null);

  async function toggleMediaPicker() {
    const next = !showMediaPicker;
    setShowMediaPicker(next);
    if (next && mediaUrls === null) {
      try {
        const res = await fetch("/api/admin/media", { cache: "no-store" });
        const data: any = await res.json().catch(() => null);
        setMediaUrls(res.ok && Array.isArray(data?.items) ? data.items : []);
      } catch {
        setMediaUrls([]);
      }
    }
  }

  async function reuseImage(url: string) {
    setBusy(true); setError(null);
    try {
      const add = await fetch(`/api/admin/products/${productId}/images`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, isPrimary: images.length === 0, sortOrder: images.length }) });
      const addData: any = await add.json().catch(() => null);
      if (!add.ok) throw new Error(addData?.error || "Could not add image.");
      setImages((prev) => [...prev, addData.image].sort((a,b)=>Number(b.isPrimary)-Number(a.isPrimary)||a.sortOrder-b.sortOrder));
    } catch (e: any) { setError(e.message || "Could not add image."); } finally { setBusy(false); }
  }

  async function upload(file: File) {
    setBusy(true); setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const up = await fetch("/api/admin/uploads", { method: "POST", body: fd });
      const upData: any = await up.json().catch(() => null);
      if (!up.ok) throw new Error(upData?.error || "Upload failed.");
      const add = await fetch(`/api/admin/products/${productId}/images`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: upData.url, publicId: upData.publicId ?? null, isPrimary: images.length === 0, sortOrder: images.length }) });
      const addData: any = await add.json().catch(() => null);
      if (!add.ok) throw new Error(addData?.error || "Could not save image.");
      setImages((prev) => [...prev, addData.image].sort((a,b)=>Number(b.isPrimary)-Number(a.isPrimary)||a.sortOrder-b.sortOrder));
    } catch (e: any) { setError(e.message || "Upload failed."); } finally { setBusy(false); }
  }

  async function setPrimary(imageId: string) {
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/admin/products/${productId}/images/${imageId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isPrimary: true }) });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not update image.");
      setImages((prev) => prev.map((img) => ({ ...img, isPrimary: img.id === imageId })).sort((a,b)=>Number(b.isPrimary)-Number(a.isPrimary)||a.sortOrder-b.sortOrder));
    } catch (e: any) { setError(e.message || "Failed."); } finally { setBusy(false); }
  }

  async function move(imageId: string, dir: -1 | 1) {
    const idx = images.findIndex((i) => i.id === imageId);
    const j = idx + dir;
    if (idx < 0 || j < 0 || j >= images.length) return;
    const a = images[idx]; const b = images[j];
    setBusy(true); setError(null);
    try {
      const r1 = await fetch(`/api/admin/products/${productId}/images/${a.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sortOrder: b.sortOrder }) });
      const r2 = await fetch(`/api/admin/products/${productId}/images/${b.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sortOrder: a.sortOrder }) });
      if (!r1.ok || !r2.ok) throw new Error("Could not reorder images.");
      const next = [...images];
      next[idx] = { ...a, sortOrder: b.sortOrder };
      next[j] = { ...b, sortOrder: a.sortOrder };
      next.sort((x,y)=>Number(y.isPrimary)-Number(x.isPrimary)||x.sortOrder-y.sortOrder);
      setImages(next);
    } catch (e: any) { setError(e.message || "Reorder failed."); } finally { setBusy(false); }
  }

  async function remove(imageId: string) {
    if (!confirm("Remove this image?")) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/admin/products/${productId}/images/${imageId}`, { method: "DELETE" });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not delete image.");
      setImages((prev) => prev.filter((img) => img.id !== imageId));
    } catch (e: any) { setError(e.message || "Failed."); } finally { setBusy(false); }
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void upload(f);
  }

  return (
    <section className="mt-6 rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#0A0A0A]">Product images</h2>
          <p className="mt-1 text-xs text-stone-500">JPG/PNG/WEBP, max 5MB. Drag and drop or click to upload. Use Up/Down to reorder.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void toggleMediaPicker()} className="inline-flex h-10 items-center rounded-full border border-[#d8d0c2] bg-white px-4 text-sm font-medium text-stone-700 hover:bg-[#FAF7F2]">
            {showMediaPicker ? "Hide library" : "Reuse image"}
          </button>
          <label className={`inline-flex h-10 cursor-pointer items-center rounded-full bg-[#0A0A0A] px-4 text-sm font-medium text-white ${busy ? "opacity-60" : ""}`}>
            {busy ? "Working..." : "Upload image"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.currentTarget.value = ""; }} />
          </label>
        </div>
      </div>
      {showMediaPicker ? (
        <div className="mt-4 rounded-xl border border-[#ece7de] bg-[#FAF7F2] p-3">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500">Previously uploaded images</p>
          {mediaUrls === null ? (
            <p className="mt-2 text-sm text-stone-500">Loading…</p>
          ) : mediaUrls.length === 0 ? (
            <p className="mt-2 text-sm text-stone-500">No images in the library yet.</p>
          ) : (
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
              {mediaUrls.map((url) => (
                <button key={url} type="button" disabled={busy} onClick={() => void reuseImage(url)} title="Add this image" className="group relative aspect-square overflow-hidden rounded-lg border border-[#e7e1d8] bg-white disabled:opacity-50">
                  <img src={url} alt="Library image" className="h-full w-full object-cover transition group-hover:scale-105" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}
      <div
        onDragEnter={(e) => { e.preventDefault(); setDragging(true); }}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={(e) => { e.preventDefault(); if (e.currentTarget === e.target) setDragging(false); }}
        onDrop={onDrop}
        className={`mt-4 rounded-xl border-2 border-dashed px-4 py-6 text-center text-sm transition ${dragging ? "border-[#C9A24B] bg-[#fbf6ea] text-[#6f5218]" : "border-[#ddd5c9] bg-[#FAF7F2] text-stone-500"}`}
      >
        {busy ? "Uploading..." : "Drag & drop an image here, or use the Upload image button."}
      </div>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      {images.length === 0 ? (
        <p className="mt-4 text-sm text-stone-500">No gallery images yet. The product image URL is still used as fallback.</p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((img, idx) => (
            <div key={img.id} className="overflow-hidden rounded-xl border border-[#e7e1d8] bg-[#FAF7F2]">
              <div className="aspect-square bg-[#efe9df]"><img src={img.url} alt="Product image" className="h-full w-full object-cover" /></div>
              <div className="space-y-2 p-2">
                <p className="truncate text-[11px] text-stone-500">{img.isPrimary ? "Primary" : `Order ${img.sortOrder}`}</p>
                <div className="flex flex-wrap gap-2">
                  {!img.isPrimary ? <button type="button" disabled={busy} onClick={() => void setPrimary(img.id)} className="text-[11px] font-medium text-[#8a6722] underline">Make primary</button> : null}
                  <button type="button" disabled={busy || idx === 0} onClick={() => void move(img.id, -1)} className="text-[11px] font-medium text-stone-700 underline disabled:opacity-40">Up</button>
                  <button type="button" disabled={busy || idx === images.length - 1} onClick={() => void move(img.id, 1)} className="text-[11px] font-medium text-stone-700 underline disabled:opacity-40">Down</button>
                  <button type="button" disabled={busy} onClick={() => void remove(img.id)} className="text-[11px] font-medium text-red-700 underline">Remove</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
