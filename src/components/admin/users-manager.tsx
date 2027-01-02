"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { formatAdminDateTime } from "@/lib/admin";
import Link from "next/link";

type Role = { id: string; name: string };
type UserRow = { id: string; name: string; email: string; phone: string | null; isActive: boolean; createdAt: string | Date; updatedAt?: string | Date; emailVerifiedAt?: string | Date | null; orderCount?: number; role: Role };
type Toast = { id: number; kind: "success" | "error"; text: string };

const PER_PAGE_OPTIONS = [10, 20, 50];

function initials(name: string) { return name.split(" ").filter(Boolean).slice(0,2).map(p=>p[0]?.toUpperCase() ?? "").join("") || "U"; }
function roleBadgeClass(roleName: string) { return roleName === "SUPER_ADMIN" ? "bg-amber-100 text-amber-800" : roleName === "ADMIN" ? "bg-sky-100 text-sky-800" : roleName === "CUSTOMER" ? "bg-stone-100 text-stone-700" : "bg-indigo-100 text-indigo-800"; }
function StatusBadge({ active }: { active: boolean }) { return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${active ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}><span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-red-500"}`} />{active ? "Active" : "Inactive"}</span>; }
function RoleBadge({ role }: { role: string }) { return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${roleBadgeClass(role)}`}>{role.replaceAll("_", " ")}</span>; }

function csvEscape(v: string) { return `"${v.replaceAll('"','""')}"`; }

export function UsersManager({
  users: initialUsers,
  roles,
  currentUserId,
  canCreate,
  canUpdate,
  canDelete,
  canManagePrivilegedRoles,
  scope = "staff",
}: {
  users: UserRow[];
  roles: Role[];
  currentUserId: string;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canManagePrivilegedRoles: boolean;
  scope?: "staff" | "customers";
}) {
  const [users, setUsers] = useState<UserRow[]>(initialUsers ?? []);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [verifiedFilter, setVerifiedFilter] = useState("ALL");
  const [ordersFilter, setOrdersFilter] = useState("ALL");
  const [sort, setSort] = useState("joined_desc");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{top:number; left:number} | null>(null);
  const [modal, setModal] = useState<null | { type: "details"|"role"|"password"|"delete"|"create"|"bulkRole"|"bulkStatus"; user?: UserRow; bulkStatus?: boolean }>(null);
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [form, setForm] = useState<any>({});
  const menuRef = useRef<HTMLDivElement | null>(null);
  const toastId = useRef(1);

  function openMenu(e: MouseEvent<HTMLButtonElement>, id: string) {
    if (menuOpenId === id) { setMenuOpenId(null); setMenuPos(null); return; }
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const menuW = 224;
    const left = Math.min(window.innerWidth - menuW - 8, Math.max(8, r.right - menuW));
    const top = Math.min(window.innerHeight - 280, r.bottom + 6);
    setMenuPos({ top, left });
    setMenuOpenId(id);
  }
  function closeMenu() { setMenuOpenId(null); setMenuPos(null); }

  function toast(kind: "success"|"error", text: string) {
    const id = toastId.current++; setToasts(t => [...t, { id, kind, text }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  }

  useEffect(() => {
    function onDoc(e: globalThis.MouseEvent) {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('[aria-haspopup="menu"]')) return;
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) { setMenuOpenId(null); setMenuPos(null); }
    }
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") { setMenuOpenId(null); setMenuPos(null); setModal(null); } }
    document.addEventListener("mousedown", onDoc); document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, []);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = users.filter(u => {
      if (roleFilter !== "ALL" && u.role.name !== roleFilter) return false;
      if (statusFilter === "ACTIVE" && !u.isActive) return false;
      if (statusFilter === "INACTIVE" && u.isActive) return false;
      if (scope === "customers") {
        if (verifiedFilter === "VERIFIED" && !u.emailVerifiedAt) return false;
        if (verifiedFilter === "UNVERIFIED" && u.emailVerifiedAt) return false;
        if (ordersFilter === "HAS_ORDERS" && !(u.orderCount ?? 0)) return false;
        if (ordersFilter === "NO_ORDERS" && (u.orderCount ?? 0) > 0) return false;
      }
      if (needle) {
        const hay = `${u.name} ${u.email} ${u.phone ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    list.sort((a,b) => {
      if (sort === "joined_asc") return +new Date(a.createdAt) - +new Date(b.createdAt);
      if (sort === "name_asc") return a.name.localeCompare(b.name);
      if (sort === "name_desc") return b.name.localeCompare(a.name);
      return +new Date(b.createdAt) - +new Date(a.createdAt);
    });
    return list;
  }, [users,q,roleFilter,statusFilter,verifiedFilter,ordersFilter,sort,scope]);

  useEffect(() => { setPage(1); }, [q,roleFilter,statusFilter,verifiedFilter,ordersFilter,sort,perPage]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page-1)*perPage, page*perPage);
  const allPagedSelected = paged.length > 0 && paged.every(u => selected[u.id]);
  const selectedIds = Object.keys(selected).filter(id => selected[id]);
  const selectedUsers = users.filter(u => selected[u.id]);

  function toggleSelectAllPaged() {
    const next = { ...selected };
    if (allPagedSelected) paged.forEach(u => { delete next[u.id]; }); else paged.forEach(u => { next[u.id] = true; });
    setSelected(next);
  }

  async function patchUser(userId: string, body: any) {
    const res = await fetch(`/api/admin/users/${userId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data: any = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || "Request failed.");
    return data.user as UserRow;
  }

  async function deleteUser(userId: string) {
    const res = await fetch(`/api/admin/users/${userId}`, { method: "DELETE" });
    const data: any = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || "Delete failed.");
  }

  function canEditTarget(u: UserRow) {
    if (u.id === currentUserId) return false;
    if (u.role.name === "SUPER_ADMIN" && !canManagePrivilegedRoles) return false;
    return true;
  }

  async function saveRole() {
    if (!modal?.user) return;
    setBusy(true);
    try { const updated = await patchUser(modal.user.id, { roleId: form.roleId }); setUsers(prev => prev.map(u => u.id===updated.id?{...u,...updated}:u)); toast("success","Role updated."); setModal(null); }
    catch(e:any){ toast("error", e.message || "Could not update role."); } finally { setBusy(false); }
  }
  async function savePassword() {
    if (!modal?.user) return;
    setBusy(true);
    try { await patchUser(modal.user.id, { password: form.password }); toast("success","Password updated."); setModal(null); }
    catch(e:any){ toast("error", e.message || "Could not update password."); } finally { setBusy(false); }
  }
  async function toggleStatus(u: UserRow) {
    if (!canEditTarget(u)) return;
    if (u.isActive && (u.role.name === "ADMIN" || u.role.name === "SUPER_ADMIN" || u.role.name === "MANAGER")) {
      if (!confirm(`Deactivate ${u.name} (${u.role.name})? They will lose access.`)) return;
    }
    setBusy(true);
    try { const updated = await patchUser(u.id, { isActive: !u.isActive }); setUsers(prev => prev.map(x => x.id===updated.id?{...x,...updated}:x)); toast("success", updated.isActive ? "User activated." : "User deactivated."); setMenuOpenId(null); }
    catch(e:any){ toast("error", e.message || "Could not update status."); } finally { setBusy(false); }
  }
  async function sendResetLink(u: UserRow) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/users/${u.id}/reset-link`, { method: "POST" });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not send reset link.");
      if (typeof data?.resetUrl === "string") {
        try { await navigator.clipboard.writeText(data.resetUrl); } catch { /* clipboard unavailable */ }
        toast("success", "Reset link generated and copied to clipboard (dev mode — email not configured).");
      } else {
        toast("success", data?.emailed === false ? "Reset link created but email delivery is not configured." : "Password reset link sent.");
      }
      setMenuOpenId(null);
    } catch (e: any) {
      toast("error", e.message || "Could not send reset link.");
    } finally {
      setBusy(false);
    }
  }
  async function sendVerification(u: UserRow) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/users/${u.id}/resend-verification`, { method: "POST" });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not send verification email.");
      if (typeof data?.verifyUrl === "string") {
        try { await navigator.clipboard.writeText(data.verifyUrl); } catch { /* clipboard unavailable */ }
        toast("success", "Verification link generated and copied to clipboard (dev mode — email not configured).");
      } else {
        toast("success", "Verification email sent.");
      }
      setMenuOpenId(null);
    } catch (e: any) {
      toast("error", e.message || "Could not send verification email.");
    } finally {
      setBusy(false);
    }
  }
  async function confirmDelete() {
    if (!modal?.user) return;
    setBusy(true);
    try { await deleteUser(modal.user.id); setUsers(prev => prev.filter(u => u.id !== modal.user!.id)); setSelected(s => { const n={...s}; delete n[modal.user!.id]; return n; }); toast("success","User deleted."); setModal(null); }
    catch(e:any){ toast("error", e.message || "Could not delete user."); } finally { setBusy(false); }
  }
  async function createUser() {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/users', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ name: form.name, email: form.email, phone: form.phone, roleId: form.roleId, password: form.password, isActive: form.isActive !== false }) });
      const data:any = await res.json().catch(()=>null);
      if(!res.ok) throw new Error(data?.error || 'Could not create user.');
      setUsers(prev => [data.user, ...prev]); toast('success','User created.'); setModal(null);
    } catch(e:any){ toast('error', e.message || 'Could not create user.'); } finally { setBusy(false); }
  }
  async function runBulkRole() {
    if (selectedUsers.length === 0) return; setBusy(true); let ok=0, fail=0;
    for (const u of selectedUsers) {
      if (!canEditTarget(u)) { fail++; continue; }
      try { const updated = await patchUser(u.id, { roleId: form.roleId }); setUsers(prev => prev.map(x => x.id===updated.id?{...x,...updated}:x)); ok++; } catch { fail++; }
    }
    setBusy(false); setModal(null); setSelected({}); toast(fail? 'error':'success', `Role updated: ${ok} succeeded, ${fail} failed/skipped.`);
  }
  async function runBulkStatus(active: boolean) {
    if (selectedUsers.length === 0) return; setBusy(true); let ok=0, fail=0;
    for (const u of selectedUsers) {
      if (!canEditTarget(u)) { fail++; continue; }
      if (!active && (u.role.name === 'ADMIN' || u.role.name === 'SUPER_ADMIN' || u.role.name === 'MANAGER')) { /* bulk deactivation - no per-item confirm, already confirmed by action */ }
      try { const updated = await patchUser(u.id, { isActive: active }); setUsers(prev => prev.map(x => x.id===updated.id?{...x,...updated}:x)); ok++; } catch { fail++; }
    }
    setBusy(false); setSelected({}); toast(fail? 'error':'success', `${active ? 'Activated' : 'Deactivated'}: ${ok} succeeded, ${fail} failed/skipped.`);
  }
  function exportCsv() {
    const rows = filtered.map(u => [u.name,u.email,u.phone ?? '',u.role.name,u.isActive?'ACTIVE':'INACTIVE',new Date(u.createdAt).toISOString()]);
    const header = ['Name','Email','Phone','Role','Status','Joined'];
    const csv = [header, ...rows].map(r => r.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type:'text/csv;charset=utf-8;' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'users.csv'; a.click(); URL.revokeObjectURL(a.href);
    toast('success','CSV exported.');
  }

  const total = users.length;
  const activeCount = users.filter(u=>u.isActive).length;
  const inactiveCount = total - activeCount;
  const adminStaffCount = users.filter(u=>['SUPER_ADMIN','ADMIN','MANAGER','STAFF'].includes(u.role.name)).length;
  return (
    <div>
      <div className="pointer-events-none fixed right-4 top-4 z-[70] space-y-2">
        {toasts.map(t => <div key={t.id} className={`pointer-events-auto rounded-xl px-4 py-3 text-sm shadow-lg ${t.kind==='success'?'bg-[#0A0A0A] text-white':'bg-red-600 text-white'}`}>{t.text}</div>)}
      </div>

      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">{scope === "customers" ? "Store accounts" : "Team & accounts"}</p>
          <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A]">{scope === "customers" ? "Customers" : "Staff users"}</h1>
          <p className="mt-2 text-sm text-stone-600">{scope === "customers" ? "View and manage customer accounts. Customer passwords are not changed from admin." : "Manage staff accounts, roles, access, and status."}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {canCreate && scope !== "customers" ? <button type="button" onClick={()=>{ setForm({name:'',email:'',phone:'',roleId: roles.find(r=>r.name==='STAFF')?.id || roles.find(r=>r.name!=='CUSTOMER')?.id || roles[0]?.id || '', password:'', isActive:true}); setModal({type:'create'}); }} className="inline-flex h-10 items-center rounded-xl bg-[#C9A24B] px-4 text-sm font-semibold text-[#0A0A0A] hover:bg-[#d8b35a]">+ Add Staff User</button> : null}
          <button type="button" onClick={exportCsv} className="inline-flex h-10 items-center rounded-xl border border-[#d8d0c2] bg-white px-4 text-sm font-medium text-stone-700 hover:border-[#b9ad98]">Export CSV</button>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Total', total],
          ['Active', activeCount],
          ['Inactive', inactiveCount],
          ['Admins / Staff', adminStaffCount],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-2xl border border-[#e7e1d8] bg-white px-4 py-3 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-[#0A0A0A]">{value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-[#e7e1d8] bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <label className="block xl:col-span-2">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-[0.14em] text-stone-500">Search</span>
            <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Name, email, or phone..." className="h-10 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15" />
          </label>
          {scope !== "customers" ? (
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-[0.14em] text-stone-500">Role</span>
            <select value={roleFilter} onChange={e=>setRoleFilter(e.target.value)} className="h-10 w-full rounded-xl border border-[#ddd5c9] bg-white px-3 text-sm outline-none focus:border-[#C9A24B]">
              <option value="ALL">All roles</option>
              {roles.map(r => <option key={r.id} value={r.name}>{r.name}</option>)}
            </select>
          </label>
          ) : null}
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-[0.14em] text-stone-500">Status</span>
            <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} className="h-10 w-full rounded-xl border border-[#ddd5c9] bg-white px-3 text-sm outline-none focus:border-[#C9A24B]">
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </label>
          {scope === "customers" ? (
            <>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium uppercase tracking-[0.14em] text-stone-500">Email</span>
                <select value={verifiedFilter} onChange={e=>setVerifiedFilter(e.target.value)} className="h-10 w-full rounded-xl border border-[#ddd5c9] bg-white px-3 text-sm outline-none focus:border-[#C9A24B]">
                  <option value="ALL">All</option>
                  <option value="VERIFIED">Verified</option>
                  <option value="UNVERIFIED">Unverified</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium uppercase tracking-[0.14em] text-stone-500">Orders</span>
                <select value={ordersFilter} onChange={e=>setOrdersFilter(e.target.value)} className="h-10 w-full rounded-xl border border-[#ddd5c9] bg-white px-3 text-sm outline-none focus:border-[#C9A24B]">
                  <option value="ALL">All</option>
                  <option value="HAS_ORDERS">Has orders</option>
                  <option value="NO_ORDERS">No orders</option>
                </select>
              </label>
            </>
          ) : null}
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium uppercase tracking-[0.14em] text-stone-500">Sort</span>
            <select value={sort} onChange={e=>setSort(e.target.value)} className="h-10 w-full rounded-xl border border-[#ddd5c9] bg-white px-3 text-sm outline-none focus:border-[#C9A24B]">
              <option value="joined_desc">Joined (newest)</option>
              <option value="joined_asc">Joined (oldest)</option>
              <option value="name_asc">Name (A-Z)</option>
              <option value="name_desc">Name (Z-A)</option>
            </select>
          </label>
        </div>
      </div>

      {selectedIds.length > 0 && canUpdate ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[#d8d0c2] bg-[#FAF7F2] p-3">
          <span className="text-sm font-medium text-[#0A0A0A]">{selectedIds.length} selected</span>
{scope !== "customers" ?           <button type="button" onClick={()=>{ setForm({roleId: roles[0]?.id || ''}); setModal({type:'bulkRole'}); }} className="h-9 rounded-lg border border-[#d8d0c2] bg-white px-3 text-xs font-medium text-stone-700">Change role</button> : null}
          <button type="button" onClick={()=>{ if(confirm(`Activate ${selectedIds.length} selected user(s)?`)) void runBulkStatus(true); }} className="h-9 rounded-lg border border-[#d8d0c2] bg-white px-3 text-xs font-medium text-stone-700">Activate</button>
          <button type="button" onClick={()=>{ if(confirm(`Deactivate ${selectedIds.length} selected user(s)? Self/last-super-admin guards still apply.`)) void runBulkStatus(false); }} className="h-9 rounded-lg border border-[#d8d0c2] bg-white px-3 text-xs font-medium text-stone-700">Deactivate</button>
          <button type="button" onClick={()=>setSelected({})} className="ml-auto h-9 px-2 text-xs font-medium text-stone-500 underline">Clear</button>
        </div>
      ) : null}
      {/* Mobile cards */}
      <div className="mt-6 grid gap-3 md:hidden">
        {paged.map((row) => (
          <article key={row.id} data-user-id={row.id} className="rounded-2xl border border-[#e7e1d8] bg-white p-4 shadow-sm">
            <div className="flex items-start gap-3">
              {canUpdate ? <input type="checkbox" checked={!!selected[row.id]} onChange={e=>setSelected(s=>({...s,[row.id]:e.target.checked}))} className="mt-1 h-4 w-4 rounded border-[#d8d0c2] accent-[#C9A24B]" aria-label={`Select ${row.name}`} /> : null}
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-semibold text-[#E7D39A]">{initials(row.name)}</div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-medium text-[#0A0A0A]">{row.name}</p>
                  {row.id === currentUserId ? <span className="inline-flex rounded-full bg-[#f3ede3] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a6722]">You</span> : null}
                </div>
                <p className="mt-0.5 truncate text-sm text-stone-500">{row.email}</p>
                <p className="mt-1 text-xs text-stone-500">{row.phone || "—"}</p>
              </div>
              <div className="relative">
                <button type="button" onClick={(e)=>openMenu(e, row.id)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#d8d0c2] text-stone-600 transition hover:bg-[#FAF7F2]" aria-label={`Actions for ${row.name}`} aria-haspopup="menu" aria-expanded={menuOpenId===row.id}>⋮</button>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <RoleBadge role={row.role.name} />
              <StatusBadge active={row.isActive} />
              <span className="ml-auto text-[11px] text-stone-500">{formatAdminDateTime(new Date(row.createdAt))}</span>
            </div>
          </article>
        ))}
        {paged.length === 0 ? <div className="rounded-2xl border border-dashed border-[#d8d0c2] bg-white px-6 py-10 text-center text-sm text-stone-500">No users match your filters.</div> : null}
      </div>

      {/* Desktop table */}
      <div className="mt-6 hidden overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-[#FAF7F2] text-left text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
              <tr>
                {canUpdate ? <th className="px-5 py-4"><input type="checkbox" checked={allPagedSelected} onChange={toggleSelectAllPaged} className="h-4 w-4 rounded border-[#d8d0c2] accent-[#C9A24B]" aria-label="Select all" /></th> : null}
                <th className="px-5 py-4">User</th>
                <th className="px-5 py-4">Phone</th>
                <th className="px-5 py-4">Role</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Joined</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe9df]">
              {paged.map((row) => (
                <tr key={row.id} data-user-id={row.id} className="align-middle transition-colors hover:bg-[#FCFAF6]">
                  {canUpdate ? <td className="px-5 py-4"><input type="checkbox" checked={!!selected[row.id]} onChange={e=>setSelected(s=>({...s,[row.id]:e.target.checked}))} className="h-4 w-4 rounded border-[#d8d0c2] accent-[#C9A24B]" aria-label={`Select ${row.name}`} /></td> : null}
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-semibold text-[#E7D39A]">{initials(row.name)}</div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {scope === "customers" ? (
                            <Link href={`/admin/customers/${row.id}`} className="truncate font-medium text-[#0A0A0A] hover:text-[#8a6722] hover:underline">{row.name}</Link>
                          ) : (
                            <p className="truncate font-medium text-[#0A0A0A]">{row.name}</p>
                          )}
                          {row.id === currentUserId ? <span className="inline-flex rounded-full bg-[#f3ede3] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a6722]">You</span> : null}
                        </div>
                        <p className="truncate text-xs text-stone-500">{row.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-stone-600">{row.phone || "—"}</td>
                  <td className="px-5 py-4"><RoleBadge role={row.role.name} /></td>
                  <td className="px-5 py-4"><StatusBadge active={row.isActive} /></td>
                  <td className="whitespace-nowrap px-5 py-4 text-xs text-stone-500">{formatAdminDateTime(new Date(row.createdAt))}</td>
                  <td className="px-5 py-4 text-right">
                    <div className="relative inline-block text-left">
                      <button type="button" onClick={(e)=>openMenu(e, row.id)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#d8d0c2] text-stone-600 transition hover:bg-[#FAF7F2]" aria-label={`Actions for ${row.name}`} aria-haspopup="menu" aria-expanded={menuOpenId===row.id}>⋮</button>
                    </div>
                  </td>
                </tr>
              ))}
              {paged.length === 0 ? <tr><td colSpan={canUpdate ? 7 : 6} className="px-5 py-10 text-center text-sm text-stone-500">No users match your filters.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-stone-500">Showing {filtered.length === 0 ? 0 : (page-1)*perPage + 1}-{Math.min(page*perPage, filtered.length)} of {filtered.length}</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm text-stone-500">Rows
            <select value={perPage} onChange={e=>setPerPage(Number(e.target.value))} className="ml-2 h-9 rounded-lg border border-[#d8d0c2] bg-white px-2 text-sm">
              {PER_PAGE_OPTIONS.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <button type="button" onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page<=1} className="h-9 rounded-lg border border-[#d8d0c2] bg-white px-3 text-sm disabled:opacity-50">Prev</button>
          <span className="text-sm text-stone-600">Page {page} / {totalPages}</span>
          <button type="button" onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={page>=totalPages} className="h-9 rounded-lg border border-[#d8d0c2] bg-white px-3 text-sm disabled:opacity-50">Next</button>
        </div>
      </div>


      {menuOpenId && menuPos ? (() => {
        const row = users.find(u => u.id === menuOpenId);
        if (!row) return null;
        return (
          <div ref={menuRef} className="fixed z-[65] w-56 rounded-xl border border-[#e7e1d8] bg-white p-1.5 shadow-xl" style={{ top: menuPos.top, left: menuPos.left }} role="menu">
            <ActionMenu row={row} currentUserId={currentUserId} canUpdate={canUpdate} canDelete={canDelete} canManagePrivilegedRoles={canManagePrivilegedRoles} onClose={closeMenu} onView={()=>{setModal({type:'details',user:row}); closeMenu();}} onRole={()=>{setForm({roleId:row.role.id}); setModal({type:'role',user:row}); closeMenu();}} onToggle={()=>{ closeMenu(); void toggleStatus(row); }} onPassword={()=>{setForm({password:''}); setModal({type:'password',user:row}); closeMenu();}} onResetLink={()=>{ closeMenu(); void sendResetLink(row); }} onVerify={()=>{ closeMenu(); void sendVerification(row); }} onDelete={()=>{setModal({type:'delete',user:row}); closeMenu();}} />
          </div>
        );
      })() : null}
      {/* Modals */}
      {modal ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-[#e7e1d8] bg-white p-6 shadow-xl">
            {modal.type === 'details' && modal.user ? (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8a6722]">User details</p>
                    <h2 className="mt-2 text-xl font-semibold text-[#0A0A0A]">{modal.user.name}</h2>
                  </div>
                  <button type="button" onClick={()=>setModal(null)} className="rounded-lg border border-[#d8d0c2] px-3 py-1.5 text-sm">Close</button>
                </div>
                <dl className="mt-5 grid gap-4 sm:grid-cols-2 text-sm">
                  <div><dt className="text-stone-500">Email</dt><dd className="mt-1 text-[#0A0A0A]">{modal.user.email}</dd></div>
                  <div><dt className="text-stone-500">Phone</dt><dd className="mt-1 text-[#0A0A0A]">{modal.user.phone || "—"}</dd></div>
                  <div><dt className="text-stone-500">Role</dt><dd className="mt-1"><RoleBadge role={modal.user.role.name} /></dd></div>
                  <div><dt className="text-stone-500">Status</dt><dd className="mt-1"><StatusBadge active={modal.user.isActive} /></dd></div>
                  <div><dt className="text-stone-500">Joined</dt><dd className="mt-1 text-[#0A0A0A]">{formatAdminDateTime(new Date(modal.user.createdAt))}</dd></div>
                  <div><dt className="text-stone-500">Last updated</dt><dd className="mt-1 text-[#0A0A0A]">{modal.user.updatedAt ? formatAdminDateTime(new Date(modal.user.updatedAt)) : "—"}</dd></div>
                </dl>
                <div className="mt-5 rounded-xl bg-[#FAF7F2] p-3 text-xs text-stone-600">Audit log: no dedicated user-change audit trail is stored in this schema yet. Status/role changes are protected server-side.</div>
              </>
            ) : null}

            {modal.type === 'role' && modal.user ? (
              <>
                <h2 className="text-xl font-semibold text-[#0A0A0A]">Change role</h2>
                <p className="mt-1 text-sm text-stone-600">{modal.user.name} ({modal.user.email})</p>
                <label className="mt-5 block">
                  <span className="mb-1.5 block text-sm font-medium text-stone-700">Role</span>
                  <select value={form.roleId || ''} onChange={e=>setForm((f:any)=>({...f,roleId:e.target.value}))} className="h-11 w-full rounded-xl border border-[#ddd5c9] bg-white px-3 text-sm">
                    {roles.map(r => {
                      const privileged = (r.name === 'SUPER_ADMIN' || r.name === 'ADMIN');
                      const disabled = !canManagePrivilegedRoles && privileged && r.id !== modal.user!.role.id;
                      return <option key={r.id} value={r.id} disabled={disabled}>{r.name}</option>;
                    })}
                  </select>
                </label>
                <div className="mt-6 flex justify-end gap-3">
                  <button type="button" onClick={()=>setModal(null)} className="h-10 rounded-xl border border-[#d8d0c2] px-4 text-sm">Cancel</button>
                  <button type="button" disabled={busy} onClick={()=>void saveRole()} className="h-10 rounded-xl bg-[#0A0A0A] px-4 text-sm font-medium text-white disabled:opacity-60">{busy ? 'Saving...' : 'Save role'}</button>
                </div>
              </>
            ) : null}

            {modal.type === 'password' && modal.user ? (
              <>
                <h2 className="text-xl font-semibold text-[#0A0A0A]">Set password</h2>
                <p className="mt-1 text-sm text-stone-600">Set a new password for {modal.user.name}. (No email reset provider is configured.)</p>
                <label className="mt-5 block">
                  <span className="mb-1.5 block text-sm font-medium text-stone-700">New password</span>
                  <input type="password" value={form.password || ''} onChange={e=>setForm((f:any)=>({...f,password:e.target.value}))} className="h-11 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" placeholder="At least 8 characters" />
                </label>
                <div className="mt-6 flex justify-end gap-3">
                  <button type="button" onClick={()=>setModal(null)} className="h-10 rounded-xl border border-[#d8d0c2] px-4 text-sm">Cancel</button>
                  <button type="button" disabled={busy || String(form.password||'').length < 8} onClick={()=>void savePassword()} className="h-10 rounded-xl bg-[#0A0A0A] px-4 text-sm font-medium text-white disabled:opacity-60">{busy ? 'Saving...' : 'Update password'}</button>
                </div>
              </>
            ) : null}

            {modal.type === 'delete' && modal.user ? (
              <>
                <h2 className="text-xl font-semibold text-[#0A0A0A]">Delete user</h2>
                <p className="mt-2 text-sm text-stone-600">Delete <span className="font-medium text-[#0A0A0A]">{modal.user.name}</span> ({modal.user.email})? This cannot be undone. Users with orders/reviews may be blocked by database constraints; deactivate instead if needed.</p>
                <div className="mt-6 flex justify-end gap-3">
                  <button type="button" onClick={()=>setModal(null)} className="h-10 rounded-xl border border-[#d8d0c2] px-4 text-sm">Cancel</button>
                  <button type="button" disabled={busy} onClick={()=>void confirmDelete()} className="h-10 rounded-xl bg-red-600 px-4 text-sm font-medium text-white disabled:opacity-60">{busy ? 'Deleting...' : 'Delete user'}</button>
                </div>
              </>
            ) : null}

            {modal.type === 'create' ? (
              <>
                <h2 className="text-xl font-semibold text-[#0A0A0A]">Add user</h2>
                <p className="mt-1 text-sm text-stone-600">Create an account (no invite email is sent).</p>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">Name</span><input value={form.name||''} onChange={e=>setForm((f:any)=>({...f,name:e.target.value}))} className="h-11 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" /></label>
                  <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">Email</span><input type="email" value={form.email||''} onChange={e=>setForm((f:any)=>({...f,email:e.target.value}))} className="h-11 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" /></label>
                  <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">Phone</span><input value={form.phone||''} onChange={e=>setForm((f:any)=>({...f,phone:e.target.value}))} className="h-11 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" placeholder="07..." /></label>
                  <label className="block"><span className="mb-1.5 block text-sm font-medium text-stone-700">Role</span>
                    <select value={form.roleId||''} onChange={e=>setForm((f:any)=>({...f,roleId:e.target.value}))} className="h-11 w-full rounded-xl border border-[#ddd5c9] bg-white px-3 text-sm">
                      {roles.map(r => { const privileged = (r.name==='SUPER_ADMIN'||r.name==='ADMIN'); const disabled = !canManagePrivilegedRoles && privileged; return <option key={r.id} value={r.id} disabled={disabled}>{r.name}</option>; })}
                    </select>
                  </label>
                  <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-medium text-stone-700">Temporary password</span><input type="password" value={form.password||''} onChange={e=>setForm((f:any)=>({...f,password:e.target.value}))} className="h-11 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" placeholder="At least 8 characters" /></label>
                  <label className="inline-flex items-center gap-2 text-sm text-stone-700"><input type="checkbox" checked={form.isActive !== false} onChange={e=>setForm((f:any)=>({...f,isActive:e.target.checked}))} className="h-4 w-4 rounded border-[#d8d0c2] accent-[#C9A24B]" /> Active</label>
                </div>
                <div className="mt-6 flex justify-end gap-3">
                  <button type="button" onClick={()=>setModal(null)} className="h-10 rounded-xl border border-[#d8d0c2] px-4 text-sm">Cancel</button>
                  <button type="button" disabled={busy} onClick={()=>void createUser()} className="h-10 rounded-xl bg-[#0A0A0A] px-4 text-sm font-medium text-white disabled:opacity-60">{busy ? 'Creating...' : 'Create user'}</button>
                </div>
              </>
            ) : null}

            {modal.type === 'bulkRole' ? (
              <>
                <h2 className="text-xl font-semibold text-[#0A0A0A]">Bulk change role</h2>
                <p className="mt-1 text-sm text-stone-600">Apply to {selectedIds.length} selected user(s). Self/last-super-admin/permission guards still apply.</p>
                <label className="mt-5 block"><span className="mb-1.5 block text-sm font-medium text-stone-700">Role</span>
                  <select value={form.roleId||''} onChange={e=>setForm((f:any)=>({...f,roleId:e.target.value}))} className="h-11 w-full rounded-xl border border-[#ddd5c9] bg-white px-3 text-sm">
                    {roles.map(r => { const privileged = (r.name==='SUPER_ADMIN'||r.name==='ADMIN'); const disabled = !canManagePrivilegedRoles && privileged; return <option key={r.id} value={r.id} disabled={disabled}>{r.name}</option>; })}
                  </select>
                </label>
                <div className="mt-6 flex justify-end gap-3">
                  <button type="button" onClick={()=>setModal(null)} className="h-10 rounded-xl border border-[#d8d0c2] px-4 text-sm">Cancel</button>
                  <button type="button" disabled={busy} onClick={()=>void runBulkRole()} className="h-10 rounded-xl bg-[#0A0A0A] px-4 text-sm font-medium text-white disabled:opacity-60">{busy ? 'Applying...' : 'Apply'}</button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}


function ActionMenu({ row, currentUserId, canUpdate, canDelete, canManagePrivilegedRoles, onClose, onView, onRole, onToggle, onPassword, onResetLink, onVerify, onDelete }: {
  row: { id:string; name:string; email:string; isActive:boolean; role:{id:string;name:string} };
  currentUserId: string;
  canUpdate: boolean;
  canDelete: boolean;
  canManagePrivilegedRoles: boolean;
  onClose: ()=>void;
  onView: ()=>void;
  onRole: ()=>void;
  onToggle: ()=>void;
  onPassword: ()=>void;
  onResetLink: ()=>void;
  onVerify: ()=>void;
  onDelete: ()=>void;
}) {
  const isSelf = row.id === currentUserId;
  const isSuperAdmin = row.role.name === 'SUPER_ADMIN';
  const canEditTarget = !isSelf && (!isSuperAdmin || canManagePrivilegedRoles) && canUpdate;
  const canDeleteTarget = !isSelf && (!isSuperAdmin || canManagePrivilegedRoles) && canDelete;
  const item = "flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-stone-700 hover:bg-[#FAF7F2] disabled:cursor-not-allowed disabled:opacity-45";
  return (
    <div className="flex flex-col">
      <button type="button" role="menuitem" className={item} onClick={onView}>View details</button>
      {row.role.name === "CUSTOMER" ? <Link href={`/admin/customers/${row.id}`} role="menuitem" className={item} onClick={onClose}>Open customer page</Link> : null}
      {canUpdate && row.role.name !== "CUSTOMER" ? <button type="button" role="menuitem" className={item} disabled={!canEditTarget} onClick={onRole}>Change role</button> : null}
      {canUpdate ? <button type="button" role="menuitem" className={item} disabled={!canEditTarget} onClick={onToggle}>{row.isActive ? 'Deactivate user' : 'Activate user'}</button> : null}
      {canUpdate && row.role.name !== "CUSTOMER" ? <button type="button" role="menuitem" className={item} disabled={!canEditTarget} onClick={onPassword}>Set password</button> : null}
      {canUpdate ? <button type="button" role="menuitem" className={item} disabled={!canEditTarget} onClick={onResetLink}>Send password reset link</button> : null}
      {canUpdate ? <button type="button" role="menuitem" className={item} disabled={!canEditTarget} onClick={onVerify}>Resend verification email</button> : null}
      {isSelf ? <div className="px-3 py-2 text-xs text-stone-500">Current account � protected</div> : null}
      {canDelete ? <div className="my-1 border-t border-[#efe9df]" /> : null}
      {canDelete ? <button type="button" role="menuitem" className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45" disabled={!canDeleteTarget} onClick={onDelete}>Delete user</button> : null}
      <button type="button" className="sr-only" onClick={onClose}>Close menu</button>
    </div>
  );
}

