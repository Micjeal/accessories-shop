"use client";

import { useEffect, useState } from "react";

type Profile = { id: string; name: string; email: string; phone: string | null; role: { name: string } };

export default function AdminProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/account/profile", { cache: "no-store" });
    if (res.status === 401) { window.location.href = "/login?next=/admin/profile"; return; }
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
      setMessage("Profile updated.");
    } else {
      setError(data?.error || "Could not save profile.");
    }
    setSaving(false);
  }

  if (loading) return <div className="rounded-2xl border border-[#e7e1d8] bg-white p-6 text-sm text-stone-500">Loading profile...</div>;

  return (
    <div className="max-w-3xl">
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Account</p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A]">My profile</h1>
        <p className="mt-2 text-sm text-stone-600">Manage your admin account details.</p>
      </header>

      {error ? <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {message ? <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p> : null}

      <section className="mt-6 rounded-2xl border border-[#e7e1d8] bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0A0A0A] text-sm font-semibold text-[#E7D39A]">
            {(profile?.name || "A").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-lg font-semibold text-[#0A0A0A]">{profile?.name || "-"}</p>
            <p className="text-sm text-stone-600">{profile?.email}</p>
            <p className="mt-1 text-xs font-medium uppercase tracking-[0.14em] text-[#8a6722]">{profile?.role?.name || "ADMIN"}</p>
          </div>
        </div>

        <form onSubmit={save} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-stone-500">Full name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} className="h-11 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15" required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-stone-500">Email</span>
            <input value={profile?.email || ""} readOnly className="h-11 w-full rounded-xl border border-[#e7e1d8] bg-[#FAF7F2] px-3 text-sm text-stone-600" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-stone-500">Phone</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15" placeholder="e.g. 0700000000" />
          </label>
          <button type="submit" disabled={saving} className="inline-flex h-11 items-center rounded-xl bg-[#0A0A0A] px-5 text-sm font-medium text-white disabled:opacity-60">
            {saving ? "Saving..." : "Save profile"}
          </button>
        </form>
      </section>
    </div>
  );
}
