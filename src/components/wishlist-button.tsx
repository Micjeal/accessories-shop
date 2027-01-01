"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

const KEY = "wishlist_product_ids";
function readIds(): string[] { try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; } }
function writeIds(ids: string[]) { try { localStorage.setItem(KEY, JSON.stringify(ids.slice(0, 200))); } catch {} }

type Ctx = { ids: Set<string>; loaded: boolean; toggle: (productId: string) => Promise<void>; busyId: string | null; };
const WishlistCtx = createContext<Ctx | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  const refresh = useCallback(async (cancelledRef?: { current: boolean }) => {
    const local = new Set(readIds());
    setIds(local);
    try {
      const res = await fetch("/api/account/wishlist", { cache: "no-store", credentials: "same-origin" });
      if (res.ok) {
        const data: any = await res.json().catch(() => null);
        const serverIds = Array.isArray(data?.items) ? data.items.map((x: any) => x.productId).filter((x: any) => typeof x === "string") : [];
        if (!cancelledRef?.current) {
          setIds(new Set(serverIds));
          writeIds(serverIds);
        }
      }
      // 401 means guest - keep local ids
    } catch {}
    if (!cancelledRef?.current) setLoaded(true);
  }, []);

  useEffect(() => {
    const cancelledRef = { current: false };
    void refresh(cancelledRef);
    const onMerged = () => { void refresh(); };
    window.addEventListener("wishlist:merged", onMerged);
    return () => { cancelledRef.current = true; window.removeEventListener("wishlist:merged", onMerged); };
  }, [pathname, refresh]);

  const toggle = useCallback(async (productId: string) => {
    const wasActive = ids.has(productId);
    const next = new Set(ids);
    if (wasActive) next.delete(productId); else next.add(productId);
    setIds(next);
    writeIds(Array.from(next));
    setBusyId(productId);
    try {
      const res = wasActive
        ? await fetch(`/api/account/wishlist/${encodeURIComponent(productId)}`, { method: "DELETE", credentials: "same-origin" })
        : await fetch("/api/account/wishlist", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ productId }) });
      if (res.status === 401) {
        // revert and send to login
        const revert = new Set(next);
        if (wasActive) revert.add(productId); else revert.delete(productId);
        setIds(revert);
        writeIds(Array.from(revert));
        router.push(`/login?next=${encodeURIComponent(pathname || "/")}`);
        return;
      }
      if (!res.ok) {
        const revert = new Set(next);
        if (wasActive) revert.add(productId); else revert.delete(productId);
        setIds(revert);
        writeIds(Array.from(revert));
        return;
      }
      // on success for guest-like cases? shouldn't happen; 401 handled.
    } catch {
      const revert = new Set(ids);
      setIds(revert);
      writeIds(Array.from(revert));
    } finally {
      setBusyId(null);
    }
  }, [ids, pathname, router]);

  const value = useMemo(() => ({ ids, loaded, toggle, busyId }), [ids, loaded, toggle, busyId]);
  return <WishlistCtx.Provider value={value}>{children}</WishlistCtx.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistCtx);
  if (!ctx) throw new Error("useWishlist must be used within WishlistProvider");
  return ctx;
}

export function WishlistButton({ productId, className = "" }: { productId: string; className?: string }) {
  const { ids, toggle, busyId } = useWishlist();
  const active = ids.has(productId);
  const busy = busyId === productId;
  return (
    <button
      type="button"
      aria-label={active ? "Remove from wishlist" : "Add to wishlist"}
      aria-pressed={active}
      disabled={busy}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); void toggle(productId); }}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e7e1d8] bg-white/90 text-sm shadow-sm transition hover:border-[#C9A24B] disabled:opacity-60 ${active ? "text-red-600" : "text-stone-500"} ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8"><path d="M12 21s-6.7-4.35-9.33-7.02A5.5 5.5 0 1 1 12 6.34a5.5 5.5 0 1 1 9.33 7.64C18.7 16.65 12 21 12 21Z"/></svg>
    </button>
  );
}

export function WishlistMerge() {
  useEffect(() => {
    const ids = readIds();
    if (ids.length === 0) return;
    (async () => {
      try {
        const res = await fetch("/api/account/wishlist/merge", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ productIds: ids }) });
        if (res.ok) { writeIds([]); window.dispatchEvent(new Event("wishlist:merged")); }
      } catch {}
    })();
  }, []);
  return null;
}
