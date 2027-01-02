"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

type Profile = { id: string; name: string; email: string; phone: string | null; createdAt: string; emailVerifiedAt?: string | null; role: { name: string } };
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
  const [pwCurrent, setPwCurrent] = useState("");
  const [pwNext, setPwNext] = useState("");
  const [pwConfirm, setPwConfirm] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [verifySending, setVerifySending] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [sessionsBusy, setSessionsBusy] = useState(false);
  const [sessionsMessage, setSessionsMessage] = useState<string | null>(null);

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

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError(null); setPwMessage(null);
    if (!pwCurrent || !pwNext) { setPwError("Enter your current password and a new password."); return; }
    if (pwNext.length < 8) { setPwError("New password must be at least 8 characters."); return; }
    if (pwNext !== pwConfirm) { setPwError("New passwords do not match."); return; }
    setPwSaving(true);
    try {
      const res = await fetch("/api/account/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: pwCurrent, newPassword: pwNext }) });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not update password.");
      setPwCurrent(""); setPwNext(""); setPwConfirm("");
      setPwMessage(data?.message || "Password updated.");
    } catch (err: any) {
      setPwError(err?.message || "Could not update password.");
    } finally {
      setPwSaving(false);
    }
  }

  async function resendVerification() {
    if (!profile?.email) return;
    setVerifySending(true); setVerifyMessage(null);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: profile.email }),
      });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not send verification email.");
      setVerifyMessage(data?.message || "Verification email sent. Check your inbox.");
    } catch (err: any) {
      setVerifyMessage(err?.message || "Could not send verification email.");
    } finally {
      setVerifySending(false);
    }
  }

  async function logoutOtherSessions() {
    if (!confirm("Sign out of all other devices and browsers? This device will stay signed in.")) return;
    setSessionsBusy(true); setSessionsMessage(null);
    try {
      const res = await fetch("/api/account/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout-others" }),
      });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not sign out other sessions.");
      setSessionsMessage(data?.message || "Other sessions signed out.");
    } catch (err: any) {
      setSessionsMessage(err?.message || "Could not sign out other sessions.");
    } finally {
      setSessionsBusy(false);
    }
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
              ["Email verification", profile?.emailVerifiedAt ? "Verified" : "Not verified"],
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

      {!profile?.emailVerifiedAt ? (
        <section className="mt-6 rounded-[20px] border border-amber-200 bg-amber-50 p-6 shadow-sm sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-amber-700">Email not verified</p>
              <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-2xl font-medium text-[#0D0C0A]">Verify your email address</h2>
              <p className="mt-1 text-sm text-stone-600">We sent a verification link to {profile?.email}. Check your inbox (and spam folder) or resend it.</p>
            </div>
            <button type="button" onClick={resendVerification} disabled={verifySending} className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-[#0D0C0A] px-6 text-sm font-medium text-white transition hover:bg-[#2a2520] disabled:opacity-60">
              {verifySending ? "Sending..." : "Resend verification email"}
            </button>
          </div>
          {verifyMessage ? <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{verifyMessage}</p> : null}
        </section>
      ) : null}

      <section className="mt-6 rounded-[20px] border border-[#E8E2D5] bg-white p-6 shadow-sm sm:p-7">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">Security</p>
          <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-2xl font-medium text-[#0D0C0A]">Change password</h2>
          <p className="mt-1 text-sm text-stone-600">Use your current password to set a new one.</p>
        </div>
        {pwError ? <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{pwError}</p> : null}
        {pwMessage ? <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{pwMessage}</p> : null}
        <form onSubmit={changePassword} className="mt-5 grid gap-4 sm:max-w-xl">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B7332]">Current password</span>
            <input type="password" autoComplete="current-password" value={pwCurrent} onChange={(e) => setPwCurrent(e.target.value)} className="h-12 w-full rounded-xl border border-[#D9D1C2] bg-white px-4 text-sm text-[#0D0C0A] outline-none transition focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/10" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B7332]">New password</span>
            <input type="password" autoComplete="new-password" minLength={8} value={pwNext} onChange={(e) => setPwNext(e.target.value)} className="h-12 w-full rounded-xl border border-[#D9D1C2] bg-white px-4 text-sm text-[#0D0C0A] outline-none transition focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/10" placeholder="At least 8 characters" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B7332]">Confirm new password</span>
            <input type="password" autoComplete="new-password" minLength={8} value={pwConfirm} onChange={(e) => setPwConfirm(e.target.value)} className="h-12 w-full rounded-xl border border-[#D9D1C2] bg-white px-4 text-sm text-[#0D0C0A] outline-none transition focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/10" placeholder="Repeat new password" />
          </label>
          <div>
            <button type="submit" disabled={pwSaving} className="inline-flex h-12 items-center rounded-full bg-[#0D0C0A] px-7 text-sm font-medium text-white transition hover:bg-[#2a2520] disabled:opacity-60">{pwSaving ? "Updating..." : "Update password"}</button>
          </div>
        </form>

        <div className="mt-6 border-t border-[#E8E2D5] pt-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">Sessions</p>
          <p className="mt-1 text-sm text-stone-600">Sign out of every other device and browser. This device stays signed in.</p>
          {sessionsMessage ? <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{sessionsMessage}</p> : null}
          <button type="button" onClick={logoutOtherSessions} disabled={sessionsBusy} className="mt-4 inline-flex h-11 items-center rounded-full border border-[#D9D1C2] px-6 text-sm font-medium text-stone-700 transition hover:border-[#8B7332]/40 disabled:opacity-60">
            {sessionsBusy ? "Signing out..." : "Log out other sessions"}
          </button>
        </div>
      </section>

      <p className="mt-6 text-sm text-stone-500">
        Need to manage delivery locations? <Link href="/account/addresses" className="font-medium text-[#8B7332] underline decoration-[#d8caa8] underline-offset-4">Go to addresses</Link>
      </p>
    </div>
  );
}
