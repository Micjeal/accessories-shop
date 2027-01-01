"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

type Profile = { id: string; name: string; email: string; phone: string | null; createdAt: string; role: { name: string } };
type Addr = { id: string; label: string | null; city: string; area: string | null; addressLine: string; isDefault: boolean };

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [defaultAddress, setDefaultAddress] = useState<Addr | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const [profileRes, addrRes] = await Promise.all([
      fetch("/api/account/profile", { cache: "no-store" }),
      fetch("/api/account/addresses", { cache: "no-store" }).catch(() => null),
    ]);
    if (profileRes.status === 401) { window.location.href = "/login?next=/account/profile"; return; }
    const data: any = await profileRes.json().catch(() => null);
    if (profileRes.ok && data?.profile) {
      setProfile(data.profile);
      setName(data.profile.name || "");
      setPhone(data.profile.phone || "");
    } else {
      setError(data?.error || "Could not load profile.");
    }
    if (addrRes && addrRes.ok) {
      const addrData: any = await addrRes.json().catch(() => null);
      const items: Addr[] = Array.isArray(addrData?.items) ? addrData.items : [];
      setDefaultAddress(items.find((a) => a.isDefault) ?? items[0] ?? null);
    }
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError(null); setMessage(null);
    const res = await fetch("/api/account/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone }) });
    const data: any = await res.json().catch(() => null);
    if (res.ok && data?.profile) {
      setProfile(data.profile);
      setName(data.profile.name || "");
      setPhone(data.profile.phone || "");
      setEditing(false);
      setMessage("Profile updated.");
    } else {
      setError(data?.error || "Could not save profile.");
    }
    setSaving(false);
  }

  if (loading) {
    return <div className="rounded-[20px] border border-[#E8E2D5] bg-white p-8 text-sm text-stone-500">Loading profile...</div>;
  }

  const location = defaultAddress ? [defaultAddress.area, defaultAddress.city].filter(Boolean).join(", ") : "Kampala, Uganda";
  const defaultAddressText = defaultAddress ? [defaultAddress.addressLine, defaultAddress.area, defaultAddress.city].filter(Boolean).join(", ") : "No default address saved";

  return (
    <div>
      <header className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">My account</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A] sm:text-5xl">Profile</h1>
        <p className="mt-2 text-sm text-stone-600">Your personal details and account information.</p>
      </header>

      {error ? <p className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {message ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p> : null}

      {/* Member summary card */}
      <section className="overflow-hidden rounded-[20px] border border-[#8B7332]/30 bg-[#0D0C0A] p-6 text-white shadow-sm sm:p-7">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#C9A46A]">Customer account</p>
            <div className="mt-4 flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#FAF7F0] font-[family-name:var(--font-cormorant)] text-xl font-medium text-[#0D0C0A] ring-1 ring-[#8B7332]/40">
                {(profile?.name || "A").slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-[family-name:var(--font-cormorant)] text-3xl font-medium tracking-tight text-[#FAF7F0]">{profile?.name || "—"}</h2>
                <p className="mt-1 text-sm text-stone-300">{profile?.email}</p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-stone-300">
              <span>{profile?.phone || "No phone added"}</span>
              <span className="text-[#8B7332]">•</span>
              <span>{location}</span>
            </div>
          </div>
          <button type="button" onClick={() => { setEditing((v) => !v); setMessage(null); setError(null); }} className="inline-flex h-11 shrink-0 items-center justify-center rounded-full border border-[#8B7332] px-6 text-sm font-medium text-[#FAF7F0] transition hover:bg-[#8B7332]/10">
            {editing ? "Close editor" : "Edit profile"}
          </button>
        </div>
      </section>

      {/* Personal details */}
      <section className="mt-6 rounded-[20px] border border-[#E8E2D5] bg-white p-6 shadow-sm sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">Personal details</p>
            <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-2xl font-medium text-[#0D0C0A]">Your information</h2>
          </div>
          {!editing ? (
            <button type="button" onClick={() => { setEditing(true); setMessage(null); setError(null); }} className="text-sm font-medium text-[#8B7332] underline decoration-[#d8caa8] underline-offset-4 hover:text-[#6f5a24]">Edit</button>
          ) : null}
        </div>

        {!editing ? (
          <dl className="mt-6 divide-y divide-[#E8E2D5]">
            {[
              ["Full name", profile?.name || "—"],
              ["Email address", profile?.email || "—"],
              ["Phone number", profile?.phone || "Not added"],
              ["Account type", profile?.role?.name === "CUSTOMER" ? "Customer" : (profile?.role?.name || "—")],
              ["Default address", defaultAddressText],
            ].map(([label, value]) => (
              <div key={label} className="grid gap-2 py-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-start sm:gap-6">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B7332]">{label}</dt>
                <dd className="text-sm leading-6 text-[#0D0C0A]">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <form onSubmit={save} className="mt-6 grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B7332]">Full name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} required className="h-12 w-full rounded-xl border border-[#D9D1C2] bg-white px-4 text-sm text-[#0D0C0A] outline-none transition focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/10" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B7332]">Email address</span>
              <input value={profile?.email || ""} disabled className="h-12 w-full rounded-xl border border-[#E8E2D5] bg-[#FAF7F0] px-4 text-sm text-stone-500" />
              <p className="mt-1.5 text-xs text-stone-500">Email is used for sign-in and cannot be changed here.</p>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B7332]">Phone number</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+256 7XX XXX XXX" className="h-12 w-full rounded-xl border border-[#D9D1C2] bg-white px-4 text-sm text-[#0D0C0A] outline-none transition focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/10" />
            </label>
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <button type="submit" disabled={saving} className="inline-flex h-12 items-center rounded-full bg-[#0D0C0A] px-7 text-sm font-medium text-white transition hover:bg-[#2a2520] disabled:opacity-60">{saving ? "Saving..." : "Save changes"}</button>
              <button type="button" onClick={() => { setEditing(false); setName(profile?.name || ""); setPhone(profile?.phone || ""); setError(null); }} className="inline-flex h-12 items-center rounded-full border border-[#D9D1C2] px-7 text-sm font-medium text-stone-700 transition hover:border-[#8B7332]/40">Cancel</button>
            </div>
          </form>
        )}
      </section>

      <p className="mt-6 text-sm text-stone-500">
        Need to manage delivery locations? <Link href="/account/addresses" className="font-medium text-[#8B7332] underline decoration-[#d8caa8] underline-offset-4">Go to addresses</Link>
      </p>
    </div>
  );
}
