"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type Settings = Record<string, any>;

const TABS = ["General","Contact","Store","Delivery","Payments","Social","SEO","Policies"] as const;
type Tab = (typeof TABS)[number];

const input = "w-full rounded-lg border border-[#d8d0c2] bg-white px-3 py-2 text-sm text-[#0A0A0A] outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15";
const label = "block text-xs font-medium uppercase tracking-wider text-stone-500";
const card = "rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm";

function Field({labelText,children,hint}:{labelText:string;children:React.ReactNode;hint?:string}) {
  return <div><label className={label}>{labelText}</label><div className="mt-1.5">{children}</div>{hint ? <p className="mt-1 text-xs text-stone-500">{hint}</p> : null}</div>;
}

function toIsoOrNull(v: string): string | null {
  const t = v.trim();
  if (!t) return null;
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
function toLocalInput(v: unknown): string {
  if (!v) return "";
  const d = v instanceof Date ? v : new Date(String(v));
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

type NavLinkRow = { label: string; href: string };

export function SettingsForm({ initial }: { initial: Settings }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("General");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoDragOver, setLogoDragOver] = useState(false);
  const [form, setForm] = useState({
    storeName: initial.storeName ?? "",
    tagline: initial.tagline ?? "",
    logoUrl: initial.logoUrl ?? "",
    faviconUrl: initial.faviconUrl ?? "",
    contactEmail: initial.contactEmail ?? "",
    contactPhone: initial.contactPhone ?? "",
    whatsappNumber: initial.whatsappNumber ?? "",
    address: initial.address ?? "",
    openingHours: initial.openingHours ?? "",
    currency: initial.currency ?? "UGX",
    announcement: initial.announcement ?? "",
    announcementActive: !!initial.announcementActive,
    announcementStartsAt: toLocalInput(initial.announcementStartsAt),
    announcementEndsAt: toLocalInput(initial.announcementEndsAt),
    navLinks: Array.isArray(initial.navLinks)
      ? initial.navLinks.map((l: any) => ({ label: String(l?.label ?? ""), href: String(l?.href ?? "") }))
      : [],
    deliveryFee: String(initial.deliveryFee ?? 0),
    deliveryKampalaFee: initial.deliveryKampalaFee ?? "",
    deliveryUpcountryFee: initial.deliveryUpcountryFee ?? "",
    freeDeliveryThreshold: initial.freeDeliveryThreshold ?? "",
    deliveryNote: initial.deliveryNote ?? "",
    estimatedDeliveryDays: initial.estimatedDeliveryDays ?? "",
    codEnabled: initial.codEnabled ?? true,
    mtnNumber: initial.mtnNumber ?? "",
    mtnName: initial.mtnName ?? "",
    airtelNumber: initial.airtelNumber ?? "",
    airtelName: initial.airtelName ?? "",
    bankDetails: initial.bankDetails ?? "",
    paymentInstructions: initial.paymentInstructions ?? "",
    facebookUrl: initial.facebookUrl ?? "",
    instagramUrl: initial.instagramUrl ?? "",
    tiktokUrl: initial.tiktokUrl ?? "",
    xUrl: initial.xUrl ?? "",
    metaTitle: initial.metaTitle ?? "",
    metaDescription: initial.metaDescription ?? "",
    ogImageUrl: initial.ogImageUrl ?? "",
    returnsPolicy: initial.returnsPolicy ?? "",
    privacyPolicy: initial.privacyPolicy ?? "",
    termsPolicy: initial.termsPolicy ?? "",
  });

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) { setForm((p) => ({ ...p, [key]: value })); }
  const numOrNull = (v: any) => (v === "" || v === null || v === undefined ? null : Number(v));

  async function uploadLogo(file: File) {
    setError(null); setNotice(null);
    if (!file.type.startsWith("image/")) { setError("Please select an image file."); return; }
    if (file.size > 5 * 1024 * 1024) { setError("Image must be 5MB or smaller."); return; }
    setLogoUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/uploads", { method: "POST", body: fd });
      const data: any = await res.json().catch(() => null);
      if (!res.ok || typeof data?.url !== "string") {
        setError(data?.error ?? "Could not upload logo.");
        return;
      }
      set("logoUrl", data.url);
      setNotice("Logo uploaded. Click Save settings to apply it.");
    } catch {
      setError("Network error while uploading logo.");
    } finally {
      setLogoUploading(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true); setError(null); setNotice(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          deliveryFee: Number(form.deliveryFee || 0),
          deliveryKampalaFee: numOrNull(form.deliveryKampalaFee),
          deliveryUpcountryFee: numOrNull(form.deliveryUpcountryFee),
          freeDeliveryThreshold: numOrNull(form.freeDeliveryThreshold),
          announcementStartsAt: toIsoOrNull(form.announcementStartsAt),
          announcementEndsAt: toIsoOrNull(form.announcementEndsAt),
          navLinks: form.navLinks.filter((l) => l.label.trim() && l.href.trim()),
        }),
      });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) { setError(data?.error ?? "Could not save settings."); return; }
      setNotice("Settings saved.");
      router.refresh();
    } catch { setError("Network error."); } finally { setPending(false); }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className={`${card} h-fit p-3`}>
        <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-stone-500">Settings</p>
        <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Settings tabs">
          {TABS.map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${tab === t ? "bg-[#0A0A0A] text-white" : "text-stone-700 hover:bg-[#FAF7F2]"}`}>
              {t}
            </button>
          ))}
        </nav>
      </aside>

      <div className="space-y-5">
        {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
        {notice ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div> : null}

        {tab === "General" ? (
          <section className={card}>
            <h2 className="font-serif text-2xl text-[#0A0A0A]">General</h2>
            <p className="mt-1 text-sm text-stone-600">Basic store identity shown across the shop.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field labelText="Shop name *"><input className={input} value={form.storeName} onChange={(e)=>set("storeName",e.target.value)} required maxLength={100} /></Field>
              <Field labelText="Tagline"><input className={input} value={form.tagline} onChange={(e)=>set("tagline",e.target.value)} maxLength={160} /></Field>
              <div>
                <p className={label}>Logo</p>
                <div
                  className={`mt-1.5 rounded-xl border border-dashed p-4 transition ${logoDragOver ? "border-[#C9A24B] bg-[#FBF6E8]" : "border-[#d8d0c2] bg-[#FAF7F2]"}`}
                  onDragOver={(e) => { e.preventDefault(); setLogoDragOver(true); }}
                  onDragLeave={() => setLogoDragOver(false)}
                  onDrop={(e) => { e.preventDefault(); setLogoDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) void uploadLogo(f); }}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e7e1d8] bg-white">
                      {form.logoUrl ? <img src={form.logoUrl} alt="Logo preview" className="h-full w-full object-contain p-1" /> : <span className="text-xs text-stone-400">No logo</span>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#0A0A0A]">Drag & drop a logo here</p>
                      <p className="mt-1 text-xs text-stone-500">JPG, PNG or WEBP. Max 5MB. You can also paste a URL below.</p>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <label className={`inline-flex h-9 cursor-pointer items-center rounded-full border border-[#d8d0c2] bg-white px-4 text-xs font-medium text-[#0A0A0A] hover:bg-[#FAF7F2] ${logoUploading ? "pointer-events-none opacity-60" : ""}`}>
                          {logoUploading ? "Uploading..." : "Upload logo"}
                          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadLogo(f); e.currentTarget.value = ""; }} />
                        </label>
                        {form.logoUrl ? <button type="button" onClick={() => set("logoUrl", "")} className="text-xs font-medium text-stone-600 underline underline-offset-4 hover:text-[#0A0A0A]">Remove logo</button> : null}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4">
                    <label className={label}>Logo URL (optional)</label>
                    <input className={`${input} mt-1.5`} value={form.logoUrl} onChange={(e)=>set("logoUrl",e.target.value)} placeholder="https://... or /icons/logo/access-logo.jpeg" />
                  </div>
                </div>
              </div>
              <Field labelText="Favicon URL"><input className={input} value={form.faviconUrl} onChange={(e)=>set("faviconUrl",e.target.value)} placeholder="https://..." /></Field>
            </div>
          </section>
        ) : null}

        {tab === "Contact" ? (
          <section className={card}>
            <h2 className="font-serif text-2xl text-[#0A0A0A]">Contact</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field labelText="Contact email"><input type="email" className={input} value={form.contactEmail} onChange={(e)=>set("contactEmail",e.target.value)} /></Field>
              <Field labelText="Phone"><input className={input} value={form.contactPhone} onChange={(e)=>set("contactPhone",e.target.value)} /></Field>
              <Field labelText="WhatsApp number"><input className={input} value={form.whatsappNumber} onChange={(e)=>set("whatsappNumber",e.target.value)} placeholder="256700000000" /></Field>
              <Field labelText="Opening hours"><input className={input} value={form.openingHours} onChange={(e)=>set("openingHours",e.target.value)} placeholder="Mon-Sat 9:00am - 6:00pm" /></Field>
              <div className="sm:col-span-2"><Field labelText="Address"><textarea className={input} rows={3} value={form.address} onChange={(e)=>set("address",e.target.value)} /></Field></div>
            </div>
          </section>
        ) : null}

        {tab === "Store" ? (
          <section className={card}>
            <h2 className="font-serif text-2xl text-[#0A0A0A]">Store</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field labelText="Currency"><input className={`${input} bg-stone-50`} value="UGX" readOnly /></Field>
              <label className="flex items-center gap-2 self-end pb-2 text-sm text-stone-700"><input type="checkbox" checked={form.announcementActive} onChange={(e)=>set("announcementActive",e.target.checked)} /> Announcement active</label>
              <div className="sm:col-span-2"><Field labelText="Announcement text"><textarea className={input} rows={3} value={form.announcement} onChange={(e)=>set("announcement",e.target.value)} maxLength={300} /></Field></div>
              <Field labelText="Announcement starts at" hint="Optional schedule. Leave empty for no start limit."><input type="datetime-local" className={input} value={form.announcementStartsAt} onChange={(e)=>set("announcementStartsAt",e.target.value)} /></Field>
              <Field labelText="Announcement ends at" hint="Optional schedule. Leave empty for no end limit."><input type="datetime-local" className={input} value={form.announcementEndsAt} onChange={(e)=>set("announcementEndsAt",e.target.value)} /></Field>
            </div>
          </section>
        ) : null}

        {tab === "Store" ? (
          <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl text-[#0A0A0A]">Navigation links</h2>
                <p className="mt-1 text-sm text-stone-600">Extra links shown in the storefront category strip, after the categories. Use internal paths like /sale or full https URLs.</p>
              </div>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, navLinks: [...p.navLinks, { label: "", href: "" }] }))}
                className="inline-flex h-9 items-center rounded-full border border-[#d8d0c2] bg-white px-4 text-xs font-medium text-[#0A0A0A] hover:bg-[#FAF7F2]"
              >
                + Add link
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {form.navLinks.length === 0 ? (
                <p className="text-sm text-stone-500">No custom links. The strip shows only built-in links and categories.</p>
              ) : (
                form.navLinks.map((link, index) => (
                  <div key={index} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
                    <input className={input} value={link.label} placeholder="Label (e.g. Sale)" maxLength={60}
                      onChange={(e) => setForm((p) => ({ ...p, navLinks: p.navLinks.map((l, i) => i === index ? { ...l, label: e.target.value } : l) }))} />
                    <input className={input} value={link.href} placeholder="/sale or https://..." maxLength={300}
                      onChange={(e) => setForm((p) => ({ ...p, navLinks: p.navLinks.map((l, i) => i === index ? { ...l, href: e.target.value } : l) }))} />
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, navLinks: p.navLinks.filter((_, i) => i !== index) }))}
                      className="inline-flex h-10 items-center justify-center rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        ) : null}

        {tab === "Delivery" ? (
          <section className={card}>
            <h2 className="font-serif text-2xl text-[#0A0A0A]">Delivery</h2>
            <p className="mt-1 text-sm text-stone-600">Server-side delivery fees. Client totals are ignored by the order API.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field labelText="Default delivery fee (UGX)"><input type="number" min={0} className={input} value={form.deliveryFee} onChange={(e)=>set("deliveryFee",e.target.value)} /></Field>
              <Field labelText="Free delivery threshold (UGX)"><input type="number" min={0} className={input} value={form.freeDeliveryThreshold} onChange={(e)=>set("freeDeliveryThreshold",e.target.value)} placeholder="e.g. 200000" /></Field>
              <Field labelText="Kampala fee (UGX)"><input type="number" min={0} className={input} value={form.deliveryKampalaFee} onChange={(e)=>set("deliveryKampalaFee",e.target.value)} /></Field>
              <Field labelText="Upcountry fee (UGX)"><input type="number" min={0} className={input} value={form.deliveryUpcountryFee} onChange={(e)=>set("deliveryUpcountryFee",e.target.value)} /></Field>
              <Field labelText="Estimated delivery days"><input className={input} value={form.estimatedDeliveryDays} onChange={(e)=>set("estimatedDeliveryDays",e.target.value)} placeholder="1-3 business days" /></Field>
              <div className="sm:col-span-2"><Field labelText="Delivery note"><textarea className={input} rows={3} value={form.deliveryNote} onChange={(e)=>set("deliveryNote",e.target.value)} /></Field></div>
            </div>
          </section>
        ) : null}

        {tab === "Payments" ? (
          <section className={card}>
            <h2 className="font-serif text-2xl text-[#0A0A0A]">Payments</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm text-stone-700 sm:col-span-2"><input type="checkbox" checked={form.codEnabled} onChange={(e)=>set("codEnabled",e.target.checked)} /> Cash on delivery enabled</label>
              <Field labelText="MTN number"><input className={input} value={form.mtnNumber} onChange={(e)=>set("mtnNumber",e.target.value)} /></Field>
              <Field labelText="MTN account name"><input className={input} value={form.mtnName} onChange={(e)=>set("mtnName",e.target.value)} /></Field>
              <Field labelText="Airtel number"><input className={input} value={form.airtelNumber} onChange={(e)=>set("airtelNumber",e.target.value)} /></Field>
              <Field labelText="Airtel account name"><input className={input} value={form.airtelName} onChange={(e)=>set("airtelName",e.target.value)} /></Field>
              <div className="sm:col-span-2"><Field labelText="Bank details"><textarea className={input} rows={3} value={form.bankDetails} onChange={(e)=>set("bankDetails",e.target.value)} /></Field></div>
              <div className="sm:col-span-2"><Field labelText="Payment instructions" hint="Shown at checkout/success."><textarea className={input} rows={4} value={form.paymentInstructions} onChange={(e)=>set("paymentInstructions",e.target.value)} /></Field></div>
            </div>
          </section>
        ) : null}

        {tab === "Social" ? (
          <section className={card}>
            <h2 className="font-serif text-2xl text-[#0A0A0A]">Social</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field labelText="Facebook URL"><input className={input} value={form.facebookUrl} onChange={(e)=>set("facebookUrl",e.target.value)} placeholder="https://..." /></Field>
              <Field labelText="Instagram URL"><input className={input} value={form.instagramUrl} onChange={(e)=>set("instagramUrl",e.target.value)} placeholder="https://..." /></Field>
              <Field labelText="TikTok URL"><input className={input} value={form.tiktokUrl} onChange={(e)=>set("tiktokUrl",e.target.value)} placeholder="https://..." /></Field>
              <Field labelText="X URL"><input className={input} value={form.xUrl} onChange={(e)=>set("xUrl",e.target.value)} placeholder="https://..." /></Field>
            </div>
          </section>
        ) : null}

        {tab === "SEO" ? (
          <section className={card}>
            <h2 className="font-serif text-2xl text-[#0A0A0A]">SEO</h2>
            <div className="mt-5 grid gap-4">
              <Field labelText="Meta title"><input className={input} value={form.metaTitle} onChange={(e)=>set("metaTitle",e.target.value)} maxLength={160} /></Field>
              <Field labelText="Meta description"><textarea className={input} rows={3} value={form.metaDescription} onChange={(e)=>set("metaDescription",e.target.value)} maxLength={300} /></Field>
              <Field labelText="OG image URL"><input className={input} value={form.ogImageUrl} onChange={(e)=>set("ogImageUrl",e.target.value)} placeholder="https://..." /></Field>
            </div>
          </section>
        ) : null}

        {tab === "Policies" ? (
          <section className={card}>
            <h2 className="font-serif text-2xl text-[#0A0A0A]">Policies</h2>
            <p className="mt-1 text-sm text-stone-600">Published on storefront policy pages when provided.</p>
            <div className="mt-5 grid gap-4">
              <Field labelText="Returns policy"><textarea className={input} rows={6} value={form.returnsPolicy} onChange={(e)=>set("returnsPolicy",e.target.value)} /></Field>
              <Field labelText="Privacy policy"><textarea className={input} rows={6} value={form.privacyPolicy} onChange={(e)=>set("privacyPolicy",e.target.value)} /></Field>
              <Field labelText="Terms"><textarea className={input} rows={6} value={form.termsPolicy} onChange={(e)=>set("termsPolicy",e.target.value)} /></Field>
            </div>
            <div className="mt-6 border-t border-[#e7e1d8] pt-5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Preview</p>
              <p className="mt-1 text-xs text-stone-500">How the policies will look on the storefront (plain text rendering).</p>
              <div className="mt-3 grid gap-4 lg:grid-cols-3">
                {([
                  ["Returns policy", form.returnsPolicy],
                  ["Privacy policy", form.privacyPolicy],
                  ["Terms", form.termsPolicy],
                ] as const).map(([title, text]) => (
                  <div key={title} className="rounded-xl border border-[#e7e1d8] bg-[#FAF7F2] p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8a6722]">{title}</p>
                    <p className="mt-2 min-h-16 whitespace-pre-line text-sm leading-6 text-stone-700">
                      {text.trim() ? text : <span className="italic text-stone-400">Nothing published yet.</span>}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        <div className="flex items-center gap-3">
          <button type="submit" disabled={pending} className="inline-flex h-11 items-center rounded-full bg-[#0A0A0A] px-6 text-sm font-semibold text-white hover:bg-[#2a2520] disabled:bg-stone-300">
            {pending ? "Saving..." : "Save settings"}
          </button>
          <p className="text-xs text-stone-500">Server-validated. Changes apply to storefront fallbacks.</p>
        </div>
      </div>
    </form>
  );
}
