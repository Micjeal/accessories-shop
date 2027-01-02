"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { neonAuthClient } from "@/lib/neon-auth/client";

const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MANAGER", "STAFF"]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getSafeNext(next: string | null): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  if (/[\u0000-\u001f\u007f]/.test(next)) return null;
  try {
    const url = new URL(next, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    if (url.pathname === "/login" || url.pathname === "/register") return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

type Mode = "login" | "register";

export function AuthPanel({ initialMode }: { initialMode: Mode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<Mode>(initialMode);

  // Keep mode in sync if route changes (e.g. /login <-> /register links)
  useEffect(() => {
    if (pathname === "/login") setMode("login");
    if (pathname === "/register") setMode("register");
  }, [pathname]);

  function switchMode(next: Mode) {
    setMode(next);
    const qs = searchParams.toString();
    const href = (next === "login" ? "/login" : "/register") + (qs ? `?${qs}` : "");
    window.history.replaceState(null, "", href);
  }

  return (
    <div className="w-full max-w-[940px]">
      <div className="mb-6 text-center md:hidden">
        <BrandLockup />
      </div>

      <div className="relative overflow-hidden rounded-[2rem] border border-[#E8E2D5] bg-white shadow-[0_18px_60px_rgba(13,12,10,0.08)]">
        {/* Mobile segmented toggle */}
        <div className="border-b border-[#E8E2D5] bg-[#FAF7F0] p-3 md:hidden">
          <div className="relative grid grid-cols-2 rounded-full bg-[#efe9dd] p-1">
            <span
              className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-[#0D0C0A] shadow-sm transition-transform duration-500"
              style={{ transform: mode === "register" ? "translateX(100%)" : "translateX(0%)", transitionTimingFunction: "cubic-bezier(0.65, 0, 0.35, 1)" }}
              aria-hidden="true"
            />
            <button type="button" onClick={() => switchMode("login")} className={`relative z-10 rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${mode === "login" ? "text-white" : "text-stone-600"}`}>Log in</button>
            <button type="button" onClick={() => switchMode("register")} className={`relative z-10 rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${mode === "register" ? "text-white" : "text-stone-600"}`}>Register</button>
          </div>
        </div>

        <div className="relative md:min-h-[640px]">
          {/* Register panel (left on desktop) */}
          <div className={`md:absolute md:inset-y-0 md:left-0 md:w-1/2 ${mode === "register" ? "block" : "hidden md:block"}`}>
            <div className="flex h-full items-center justify-center p-6 sm:p-10 md:p-12" aria-hidden={mode !== "register"} inert={mode !== "register" ? true : undefined}>
              <RegisterFormPanel active={mode === "register"} onSwitch={() => switchMode("login")} />
            </div>
          </div>

          {/* Login panel (right on desktop) */}
          <div className={`md:absolute md:inset-y-0 md:right-0 md:w-1/2 ${mode === "login" ? "block" : "hidden md:block"}`}>
            <div className="flex h-full items-center justify-center p-6 sm:p-10 md:p-12" aria-hidden={mode !== "login"} inert={mode !== "login" ? true : undefined}>
              <LoginFormPanel active={mode === "login"} onSwitch={() => switchMode("register")} />
            </div>
          </div>

          {/* Desktop sliding overlay */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 z-20 hidden w-1/2 md:block"
            style={{ transform: mode === "register" ? "translateX(100%)" : "translateX(0%)", transition: "transform 0.6s cubic-bezier(0.65, 0, 0.35, 1)" }}
            aria-hidden="true"
          >
            <div className="pointer-events-auto relative flex h-full flex-col items-center justify-center overflow-hidden bg-[#0D0C0A] px-10 py-12 text-center text-white">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(139,115,50,0.28),_transparent_42%),linear-gradient(180deg,_#141311,_#0D0C0A)]" />
              <div className="absolute -left-16 top-16 h-40 w-40 rounded-full border border-[#8B7332]/20" />
              <div className="absolute -right-10 bottom-10 h-56 w-56 rounded-full border border-[#8B7332]/15" />
              <div className="relative max-w-sm">
                <BrandLockup dark />
                <p className="mt-10 text-[11px] font-semibold uppercase tracking-[0.32em] text-[#C9A46A]">
                  {mode === "login" ? "New here?" : "Welcome back"}
                </p>
                <h2 className="mt-4 font-[family-name:var(--font-cormorant)] font-medium text-4xl leading-tight tracking-tight text-[#FAF7F0]">
                  {mode === "login" ? "Create your account" : "Log in to your account"}
                </h2>
                <p className="mt-4 text-sm leading-7 text-stone-300">
                  {mode === "login"
                    ? "Join Accessories Shop to save your details, track orders, and shop faster across Kampala and beyond."
                    : "Sign in to manage your orders, wishlist, and profile — your accessories are waiting."}
                </p>
                <button
                  type="button"
                  onClick={() => switchMode(mode === "login" ? "register" : "login")}
                  className="mt-8 inline-flex h-12 items-center justify-center rounded-full border border-[#8B7332] px-8 text-sm font-semibold text-[#FAF7F0] transition-colors hover:bg-[#8B7332]/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A46A]/50"
                >
                  {mode === "login" ? "Register" : "Log in"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="mt-5 text-center text-xs text-stone-500">
        <Link href="/" className="underline decoration-[#d8d0c2] underline-offset-4 hover:text-[#0D0C0A]">Back to shop</Link>
      </p>
    </div>
  );
}

function BrandLockup({ dark = false }: { dark?: boolean }) {
  return (
    <div className={`inline-flex flex-col items-center ${dark ? "text-white" : "text-[#0D0C0A]"}`}>
      <div className="inline-flex items-center gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold tracking-[0.08em] ring-1 ${dark ? "bg-[#FAF7F0] text-[#0D0C0A] ring-[#8B7332]/40" : "bg-[#0D0C0A] text-[#C9A46A] ring-[#8B7332]/30"}`}>A</span>
        <span className="font-[family-name:var(--font-cormorant)] font-medium text-2xl tracking-tight sm:text-[1.8rem]">
          Accessories <span className={dark ? "text-[#C9A46A]" : "text-[#8B7332]"}>Shop</span>
        </span>
      </div>
      <span className={`mt-2 text-[10px] font-semibold uppercase tracking-[0.3em] ${dark ? "text-stone-400" : "text-stone-500"}`}>Kampala • Uganda</span>
    </div>
  );
}

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-[#2b2722]">{children}</label>;
}

function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`h-12 w-full rounded-xl border border-[#D9D1C2] bg-white px-4 text-sm text-[#0D0C0A] outline-none transition placeholder:text-stone-400 focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/12 ${props.className ?? ""}`} />;
}

function PasswordInput({ id, name, value, onChange, placeholder, autoComplete, disabled, tabIndex }: { id: string; name: string; value: string; onChange: (v: string) => void; placeholder: string; autoComplete: string; disabled?: boolean; tabIndex?: number; }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <TextInput id={id} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} required value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} disabled={disabled} tabIndex={tabIndex} className="pr-12" />
      <button type="button" onClick={() => setShow(s => !s)} tabIndex={tabIndex} className="absolute inset-y-0 right-0 inline-flex w-12 items-center justify-center text-stone-500 hover:text-[#0D0C0A]" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
        {show ? (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 10.7a2 2 0 102.8 2.8"/><path d="M9.5 5.1A11.4 11.4 0 0112 4.8c5 0 8.7 3.4 10 7.2a11 11 0 01-4.1 5.3M6.2 6.3A11 11 0 002 12c1.3 3.8 5 7.2 10 7.2 1.7 0 3.3-.4 4.8-1.1"/></svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="2.7"/></svg>
        )}
      </button>
    </div>
  );
}

function LoginFormPanel({ active, onSwitch }: { active: boolean; onSwitch: () => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [neonPending, setNeonPending] = useState<"google" | "otp-send" | "otp-verify" | "sync" | null>(null);
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingNeonUser, setPendingNeonUser] = useState<{ email: string; name?: string | null } | null>(null);
  const tabIndex = active ? 0 : -1;

  function destinationForRole(roleName?: string) {
    const isAdminRole = roleName ? ADMIN_ROLES.has(roleName) : false;
    const isCustomer = roleName === "CUSTOMER";
    let destination = isAdminRole ? "/admin" : "/";
    const safeNext = getSafeNext(searchParams.get("next"));
    const nextIsAdminArea = safeNext === "/admin" || (safeNext?.startsWith("/admin/") ?? false);
    if (safeNext && !(isCustomer && nextIsAdminArea)) { destination = safeNext; }
    return destination;
  }

  async function syncNeonSession() {
    const res = await fetch("/api/auth/neon/sync", { method: "POST" });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(typeof data?.error === "string" ? data.error : "Could not complete sign-in.");
    return data;
  }

  useEffect(() => {
    if (!active) return;
    // After OAuth redirect, Neon Auth may have a session. Do NOT auto-complete:
    // wait for the user to click "Continue" so sign-in is explicit.
    let cancelled = false;
    (async () => {
      try {
        const session = await neonAuthClient.getSession();
        const user = (session as any)?.data?.user ?? (session as any)?.user;
        if (!user?.email || cancelled) return;
        setPendingNeonUser({ email: String(user.email), name: user.name ?? null });
        setNotice(`Google sign-in is ready for ${String(user.email)}. Click Continue to finish.`);
      } catch {
        // No Neon session to sync; ignore.
      }
    })();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  async function continueNeonSignIn() {
    setError(null); setNotice(null);
    setNeonPending("sync");
    try {
      const data = await syncNeonSession();
      router.replace(destinationForRole(data?.role?.name));
      router.refresh();
    } catch (e: any) {
      setError(e?.message || "Could not complete sign-in.");
    } finally {
      setNeonPending(null);
    }
  }

  async function cancelNeonSignIn() {
    setError(null); setNotice(null);
    setPendingNeonUser(null);
    try {
      await (neonAuthClient as any).signOut?.();
    } catch {
      // ignore
    }
  }

  async function handleGoogle() {
    setError(null); setNotice(null);
    setNeonPending("google");
    try {
      const callbackURL = window.location.origin + (window.location.pathname + window.location.search);
      await (neonAuthClient as any).signIn.social({ provider: "google", callbackURL });
    } catch (e: any) {
      setError(e?.message || "Google sign-in could not start.");
      setNeonPending(null);
    }
  }

  async function sendEmailCode() {
    setError(null); setNotice(null);
    const clean = email.trim().toLowerCase();
    if (!clean || !EMAIL_RE.test(clean)) { setError("Enter a valid email address first."); return; }
    setNeonPending("otp-send");
    try {
      const result = await (neonAuthClient as any).emailOtp.sendVerificationOtp({ email: clean, type: "sign-in" });
      if (result?.error) throw new Error(result.error.message || "Could not send code.");
      setOtpStep(true);
      setNotice(`We sent a sign-in code to ${clean}. Enter it below to continue.`);
    } catch (e: any) {
      setError(e?.message || "Could not send email code.");
    } finally {
      setNeonPending(null);
    }
  }

  async function verifyEmailCode() {
    setError(null); setNotice(null);
    const clean = email.trim().toLowerCase();
    if (!clean || !EMAIL_RE.test(clean)) { setError("Enter a valid email address first."); return; }
    if (!otp.trim()) { setError("Enter the code from your email."); return; }
    setNeonPending("otp-verify");
    try {
      const result = await (neonAuthClient as any).signIn.emailOtp({ email: clean, otp: otp.trim() });
      if (result?.error) throw new Error(result.error.message || "Invalid code.");
      const data = await syncNeonSession();
      router.replace(destinationForRole(data?.role?.name));
      router.refresh();
    } catch (e: any) {
      setError(e?.message || "Could not verify code.");
    } finally {
      setNeonPending(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null); setNotice(null);
    if (!email.trim() || !password) { setError("Enter your email and password."); return; }
    setPending(true);
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const data = await response.json().catch(() => null);
      if (!response.ok) { setError(typeof data?.error === "string" ? data.error : "Unable to log in. Please try again."); return; }
      const destination = destinationForRole(data?.role?.name);
      router.replace(destination);
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="w-full max-w-md">
      <div className="mb-8 md:hidden">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8B7332]">Welcome back</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] font-medium text-4xl tracking-tight text-[#0D0C0A]">Log in</h1>
        <p className="mt-2 text-sm text-stone-600">Track orders and manage your shopping.</p>
      </div>
      <div className="hidden md:block">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8B7332]">Welcome back</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] font-medium text-4xl tracking-tight text-[#0D0C0A]">Log in</h1>
        <p className="mt-2 text-sm text-stone-600">Use your email and password to continue.</p>
      </div>

      {error ? <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4" aria-hidden={!active}>
        <div>
          <FieldLabel htmlFor="login-email">Email</FieldLabel>
          <TextInput id="login-email" name="email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" tabIndex={tabIndex} disabled={pending} />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <FieldLabel htmlFor="login-password">Password</FieldLabel>
            <Link href="/forgot-password" tabIndex={tabIndex} className="text-xs font-medium text-[#8B7332] underline decoration-[#d8caa8] underline-offset-4 hover:text-[#6f5a24]">
              Forgot password?
            </Link>
          </div>
          <PasswordInput id="login-password" name="password" value={password} onChange={setPassword} placeholder="Your password" autoComplete="current-password" disabled={pending} tabIndex={tabIndex} />
        </div>
        <button type="submit" tabIndex={tabIndex} disabled={pending || !active || !!neonPending} className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#0D0C0A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#2a2520] disabled:cursor-not-allowed disabled:opacity-60">
          {pending ? "Logging in..." : "Log in"}
        </button>
      </form>

      <div className="mt-6">
        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-[#E8E2D5]" />
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-stone-400">Or continue with</span>
          <div className="h-px flex-1 bg-[#E8E2D5]" />
        </div>
        {notice ? <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p> : null}

        {pendingNeonUser ? (
          <div className="mt-4 rounded-2xl border border-[#D9D1C2] bg-[#FAF7F0] p-4">
            <p className="text-sm font-medium text-[#0D0C0A]">Google sign-in ready</p>
            <p className="mt-1 text-sm text-stone-600">{pendingNeonUser.email}</p>
            <p className="mt-2 text-xs text-stone-500">Click Continue to finish signing in to this shop account.</p>
            <div className="mt-4 flex gap-2">
              <button type="button" tabIndex={tabIndex} onClick={() => void continueNeonSignIn()} disabled={!active || !!neonPending} className="inline-flex h-10 items-center justify-center rounded-full bg-[#0D0C0A] px-4 text-sm font-medium text-white disabled:opacity-60">
                {neonPending === "sync" ? "Continuing..." : "Continue"}
              </button>
              <button type="button" tabIndex={tabIndex} onClick={() => void cancelNeonSignIn()} disabled={!active || !!neonPending} className="inline-flex h-10 items-center justify-center rounded-full border border-[#D9D1C2] bg-white px-4 text-sm font-medium text-stone-700 disabled:opacity-60">
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        <div className="mt-4 grid gap-3">
          <button type="button" tabIndex={tabIndex} onClick={() => void handleGoogle()} disabled={!active || pending || !!neonPending || !!pendingNeonUser} className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-full border border-[#D9D1C2] bg-white px-4 text-sm font-medium text-[#0D0C0A] transition hover:bg-[#FAF7F0] disabled:cursor-not-allowed disabled:opacity-60">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4"><path fill="#4285F4" d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.3-1 2.4-2.1 3.1v2.6h3.4c2-1.8 3-4.5 3-7.5Z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.4-2.6c-.9.6-2.1 1-3.3 1-2.6 0-4.8-1.8-5.6-4.2H2.9v2.7A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 13.8A6 6 0 0 1 6.1 12c0-.6.1-1.2.3-1.8V7.5H2.9A10 10 0 0 0 2 12c0 1.6.4 3.1 1 4.5l3.4-2.7Z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9C16.9 2.9 14.7 2 12 2A10 10 0 0 0 2.9 7.5l3.5 2.7c.8-2.4 3-4.2 5.6-4.2Z"/></svg>
            {neonPending === "google" ? "Connecting..." : "Continue with Google"}
          </button>

          {!otpStep ? (
            <div className="rounded-2xl border border-[#E8E2D5] bg-white p-4">
              <p className="text-sm font-medium text-[#0D0C0A]">Sign in with email code</p>
              <p className="mt-1 text-xs text-stone-500">Enter your email address above first, then we&apos;ll send a code.</p>
              <div className="mt-3">
                <button type="button" tabIndex={tabIndex} onClick={() => void sendEmailCode()} disabled={!active || pending || !!neonPending} className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#D9D1C2] bg-white px-4 text-sm font-medium text-[#0D0C0A] transition hover:bg-[#FAF7F0] disabled:cursor-not-allowed disabled:opacity-60">
                  {neonPending === "otp-send" ? "Sending code..." : "Email me a sign-in code"}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E8E2D5] bg-[#FAF7F0] p-4">
              <p className="text-sm font-medium text-[#0D0C0A]">Enter email code</p>
              <p className="mt-1 text-xs text-stone-600">Code sent to <span className="font-medium text-[#0D0C0A]">{email.trim().toLowerCase()}</span></p>
              <label htmlFor="login-otp" className="mt-3 mb-1.5 block text-sm font-medium text-[#2b2722]">Email code</label>
              <input id="login-otp" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="Enter the code from your email" className="h-12 w-full rounded-xl border border-[#D9D1C2] bg-white px-4 text-sm text-[#0D0C0A] outline-none transition placeholder:text-stone-400 focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/12" />
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => void verifyEmailCode()} disabled={!active || !!neonPending} className="inline-flex h-10 items-center justify-center rounded-full bg-[#0D0C0A] px-4 text-sm font-medium text-white disabled:opacity-60">{neonPending === "otp-verify" ? "Verifying..." : "Verify code"}</button>
                <button type="button" onClick={() => void sendEmailCode()} disabled={!active || !!neonPending} className="inline-flex h-10 items-center justify-center rounded-full border border-[#D9D1C2] bg-white px-4 text-sm font-medium text-stone-700 disabled:opacity-60">Resend</button>
                <button type="button" onClick={() => { setOtpStep(false); setOtp(""); setNotice(null); }} disabled={!active || !!neonPending} className="inline-flex h-10 items-center justify-center rounded-full px-2 text-sm font-medium text-stone-600 underline decoration-[#d8caa8] underline-offset-4 disabled:opacity-60">Change email</button>
              </div>
            </div>
          )}
        </div>
        <p className="mt-3 text-xs text-stone-500">Google and email-code sign-in are for customer accounts.</p>
      </div>

      <p className="mt-7 text-center text-sm text-stone-600 md:hidden">
        Don&apos;t have an account?{" "}
        <button type="button" onClick={onSwitch} className="font-medium text-[#0D0C0A] underline decoration-[#8B7332] underline-offset-4">Register</button>
      </p>
    </div>
  );
}

function RegisterFormPanel({ active, onSwitch }: { active: boolean; onSwitch: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const tabIndex = active ? 0 : -1;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) { setError("Enter your full name (at least 2 characters)."); return; }
    if (!EMAIL_RE.test(email.trim())) { setError("Enter a valid email address."); return; }
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    setPending(true);
    try {
      const response = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, phone, password }) });
      const data = await response.json().catch(() => null);
      if (!response.ok) { setError(typeof data?.error === "string" ? data.error : "Unable to create your account. Please try again."); return; }
      // Land on the profile page so new users see the email-verification prompt.
      router.replace(data?.emailVerified === false ? "/account/profile" : "/");
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="w-full max-w-md">
      <div className="mb-8 md:hidden">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8B7332]">Join the shop</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] font-medium text-4xl tracking-tight text-[#0D0C0A]">Create account</h1>
        <p className="mt-2 text-sm text-stone-600">Save your details and follow your orders.</p>
      </div>
      <div className="hidden md:block">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8B7332]">Join the shop</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] font-medium text-4xl tracking-tight text-[#0D0C0A]">Create account</h1>
        <p className="mt-2 text-sm text-stone-600">A few details to get you started.</p>
      </div>

      {error ? <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4" aria-hidden={!active}>
        <div>
          <FieldLabel htmlFor="register-name">Full name</FieldLabel>
          <TextInput id="register-name" name="name" type="text" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" tabIndex={tabIndex} disabled={pending} />
        </div>
        <div>
          <FieldLabel htmlFor="register-email">Email</FieldLabel>
          <TextInput id="register-email" name="email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" tabIndex={tabIndex} disabled={pending} />
        </div>
        <div>
          <FieldLabel htmlFor="register-phone">Phone <span className="font-normal text-stone-500">(optional)</span></FieldLabel>
          <TextInput id="register-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+256 7XX XXX XXX" tabIndex={tabIndex} disabled={pending} />
        </div>
        <div>
          <FieldLabel htmlFor="register-password">Password</FieldLabel>
          <PasswordInput id="register-password" name="password" value={password} onChange={setPassword} placeholder="At least 8 characters" autoComplete="new-password" disabled={pending} tabIndex={tabIndex} />
          <p className="mt-1.5 text-xs text-stone-500">Use at least 8 characters.</p>
        </div>
        <button type="submit" tabIndex={tabIndex} disabled={pending || !active} className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#0D0C0A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#2a2520] disabled:cursor-not-allowed disabled:opacity-60">
          {pending ? "Creating account..." : "Register"}
        </button>
      </form>

      <p className="mt-7 text-center text-sm text-stone-600 md:hidden">
        Already have an account?{" "}
        <button type="button" onClick={onSwitch} className="font-medium text-[#0D0C0A] underline decoration-[#8B7332] underline-offset-4">Log in</button>
      </p>
    </div>
  );
}
