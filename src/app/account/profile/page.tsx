"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

type Profile = { id: string; name: string; email: string; phone: string | null; createdAt: string; role: { name: string } };

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/account/profile", { cache: "no-store" });
    if (res.status === 401) { window.location.href = "/login?next=/account/profile"; return; }
    const data: any = await res.json().catch(() => null);
    if (res.ok && data?.profile) {
      setProfile(data.profile);
      setName(data.profile.name || "");
      setPhone(data.profile.phone || "");
    } else {
      setError(data?.error || "Could not load profile.");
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
    return <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6"><p className="text-sm text-stone-500">Loading profile...</p></div>;
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">My account</p>
          <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A]">Profile</h1>
          <p className="mt-2 text-sm text-stone-600">View and update your personal details.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/account/orders" className="inline-flex h-10 items-center rounded-full border border-[#d8d0c2] bg-white px-4 text-sm font-medium text-stone-700 hover:border-[#b9ad98]">Orders</Link>
          <Link href="/account/addresses" className="inline-flex h-10 items-center rounded-full border border-[#d8d0c2] bg-white px-4 text-sm font-medium text-stone-700 hover:border-[#b9ad98]">Addresses</Link>
          <Link href="/account/wishlist" className="inline-flex h-10 items-center rounded-full border border-[#d8d0c2] bg-white px-4 text-sm font-medium text-stone-700 hover:border-[#b9ad98]">Wishlist</Link>
        </div>
      </header>

      {error ? <p className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {message ? <p className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p> : null}

      <div className="mt-8 rounded-[1.75rem] border border-[#e7e1d8] bg-white p-6 shadow-sm sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#0A0A0A]">Personal details</p>
            <p className="mt-1 text-sm text-stone-500">Your email is used for sign-in.</p>
          </div>
          {!editing ? (
            <button type="button" onClick={() => { setEditing(true); setMessage(null); setError(null); }} className="inline-flex h-10 items-center rounded-full bg-[#0A0A0A] px-5 text-sm font-medium text-white">Edit profile</button>
          ) : null}
        </div>

        {!editing ? (
          <dl className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">Name</dt>
              <dd className="mt-2 text-sm text-[#0A0A0A]">{profile?.name || "—"}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">Email</dt>
              <dd className="mt-2 text-sm text-[#0A0A0A]">{profile?.email || "—"}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">Phone</dt>
              <dd className="mt-2 text-sm text-[#0A0A0A]">{profile?.phone || "Not added"}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">Account type</dt>
              <dd className="mt-2 text-sm text-[#0A0A0A]">{profile?.role?.name === "CUSTOMER" ? "Customer" : profile?.role?.name || "—"}</dd>
            </div>
          </dl>
        ) : (
          <form onSubmit={save} className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-stone-800">Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} required className="h-11 w-full rounded-xl border border-[#ddd5c9] bg-white px-3.5 text-sm text-[#0A0A0A] outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-stone-800">Email</span>
              <input value={profile?.email || ""} disabled className="h-11 w-full rounded-xl border border-[#e7e1d8] bg-[#FAF7F2] px-3.5 text-sm text-stone-500" />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-stone-800">Phone</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07..." className="h-11 w-full rounded-xl border border-[#ddd5c9] bg-white px-3.5 text-sm text-[#0A0A0A] outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15" />
            </label>
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <button type="submit" disabled={saving} className="inline-flex h-11 items-center rounded-full bg-[#0A0A0A] px-6 text-sm font-medium text-white disabled:opacity-60">{saving ? "Saving..." : "Save changes"}</button>
              <button type="button" onClick={() => { setEditing(false); setName(profile?.name || ""); setPhone(profile?.phone || ""); setError(null); }} className="inline-flex h-11 items-center rounded-full border border-[#d8d0c2] px-6 text-sm font-medium text-stone-700">Cancel</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
