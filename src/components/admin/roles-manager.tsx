"use client";

import { useMemo, useState } from "react";

type Permission = { id: string; name: string; description: string | null };
type Role = { id: string; name: string; description: string | null; usersCount: number; permissions: Permission[] };

const input = "w-full rounded-lg border border-[#d8d0c2] bg-white px-3 py-2 text-sm text-[#0A0A0A] outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15";

function groupName(permissionName: string) {
  return permissionName.split(":")[0]?.toUpperCase() || "OTHER";
}

export function RolesManager({ initialRoles, permissions }: { initialRoles: Role[]; permissions: Permission[] }) {
  const [roles, setRoles] = useState<Role[]>(initialRoles);
  const [selectedId, setSelectedId] = useState<string>(initialRoles[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDescription, setNewRoleDescription] = useState("");

  const selected = roles.find((r) => r.id === selectedId) ?? roles[0] ?? null;
  const selectedPermissionIds = useMemo(() => new Set((selected?.permissions ?? []).map((p) => p.id)), [selected]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = permissions.filter((p) => !q || p.name.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q));
    const map = new Map<string, Permission[]>();
    for (const p of filtered) {
      const key = groupName(p.name);
      const arr = map.get(key) ?? [];
      arr.push(p);
      map.set(key, arr);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [permissions, query]);

  function updateSelectedLocal(updater: (role: Role) => Role) {
    if (!selected) return;
    setRoles((prev) => prev.map((r) => (r.id === selected.id ? updater(r) : r)));
  }

  function togglePermission(permission: Permission) {
    if (!selected) return;
    updateSelectedLocal((r) => {
      const has = r.permissions.some((p) => p.id === permission.id);
      return {
        ...r,
        permissions: has ? r.permissions.filter((p) => p.id !== permission.id) : [...r.permissions, permission].sort((a, b) => a.name.localeCompare(b.name)),
      };
    });
  }

  function setGroup(groupPerms: Permission[], enabled: boolean) {
    if (!selected) return;
    updateSelectedLocal((r) => {
      const next = new Map(r.permissions.map((p) => [p.id, p]));
      for (const p of groupPerms) {
        if (enabled) next.set(p.id, p);
        else next.delete(p.id);
      }
      return { ...r, permissions: [...next.values()].sort((a, b) => a.name.localeCompare(b.name)) };
    });
  }

  async function saveRole() {
    if (!selected) return;
    setSaving(true); setError(null); setNotice(null);
    try {
      const res = await fetch(`/api/admin/roles/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: selected.description ?? "", permissionIds: selected.permissions.map((p) => p.id) }),
      });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) { setError(data?.error ?? "Could not save role."); return; }
      setRoles((prev) => prev.map((r) => (r.id === selected.id ? data.role : r)));
      setNotice(`Saved ${data.role?.name ?? "role"} permissions.`);
    } catch {
      setError("Network error while saving role.");
    } finally {
      setSaving(false);
    }
  }

  async function createRole() {
    const name = newRoleName.trim();
    if (!name) { setError("Role name is required."); return; }
    setCreating(true); setError(null); setNotice(null);
    try {
      const res = await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description: newRoleDescription, permissionIds: [] }),
      });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) { setError(data?.error ?? "Could not create role."); return; }
      setRoles((prev) => [...prev, data.role].sort((a,b)=>a.name.localeCompare(b.name)));
      setSelectedId(data.role.id);
      setNewRoleName("");
      setNewRoleDescription("");
      setNotice(`Role ${data.role.name} created. Assign permissions and save.`);
    } catch {
      setError("Network error while creating role.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Access control</p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A]">Roles &amp; Permissions</h1>
        <p className="mt-2 max-w-2xl text-sm text-stone-600">Choose what each staff role can do. These roles appear when adding staff users.</p>
      </header>

      {error ? <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {notice ? <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div> : null}

      <div className="mt-6 grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <div className="rounded-2xl border border-[#e7e1d8] bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Roles</p>
            <div className="mt-3 space-y-2">
              {roles.map((role) => (
                <button key={role.id} type="button" onClick={() => { setSelectedId(role.id); setError(null); setNotice(null); }} className={`w-full rounded-xl border px-3 py-3 text-left transition ${selected?.id === role.id ? "border-[#C9A24B] bg-[#FBF6E8]" : "border-[#e7e1d8] bg-white hover:bg-[#FAF7F2]"}`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#0A0A0A]">{role.name}</span>
                    <span className="rounded-full bg-[#F3EEE7] px-2 py-0.5 text-[10px] font-medium text-stone-600">{role.usersCount} user{role.usersCount === 1 ? "" : "s"}</span>
                  </div>
                  <p className="mt-1 text-xs text-stone-500">{role.permissions.length} permission{role.permissions.length === 1 ? "" : "s"}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e7e1d8] bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Create role</p>
            <div className="mt-3 space-y-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-stone-500">Role name</span>
                <input className={input} value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} placeholder="e.g. SUPPORT" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-stone-500">Description</span>
                <input className={input} value={newRoleDescription} onChange={(e) => setNewRoleDescription(e.target.value)} placeholder="What this role does" />
              </label>
              <button type="button" onClick={() => void createRole()} disabled={creating} className="inline-flex h-10 items-center rounded-xl bg-[#0A0A0A] px-4 text-sm font-medium text-white disabled:opacity-60">{creating ? "Creating..." : "Create role"}</button>
            </div>
          </div>
        </aside>

        <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
          {selected ? (
            <>
              <div className="flex flex-col gap-4 border-b border-[#efe9df] pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Selected role</p>
                  <h2 className="mt-2 font-serif text-3xl tracking-tight text-[#0A0A0A]">{selected.name}</h2>
                  <p className="mt-1 text-sm text-stone-600">{selected.usersCount} assigned user{selected.usersCount === 1 ? "" : "s"}. {selected.name === "SUPER_ADMIN" ? "SUPER_ADMIN is protected." : "Changes apply to users with this role."}</p>
                </div>
                <button type="button" onClick={() => void saveRole()} disabled={saving} className="inline-flex h-10 items-center rounded-xl bg-[#C9A24B] px-4 text-sm font-semibold text-[#0A0A0A] hover:bg-[#d8b35a] disabled:opacity-60">{saving ? "Saving..." : "Save permissions"}</button>
              </div>

              <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-stone-500">Role description</span>
                  <input className={input} value={selected.description ?? ""} onChange={(e) => updateSelectedLocal((r) => ({ ...r, description: e.target.value }))} placeholder="Describe this role" />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-stone-500">Filter permissions</span>
                  <input className={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search permissions..." />
                </label>
              </div>

              <div className="mt-6 space-y-5">
                {grouped.map(([group, perms]) => {
                  const allOn = perms.every((p) => selectedPermissionIds.has(p.id));
                  return (
                    <div key={group} className="rounded-xl border border-[#efe9df]">
                      <div className="flex items-center justify-between gap-3 border-b border-[#efe9df] bg-[#FAF7F2] px-4 py-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-600">{group}</p>
                          <p className="mt-0.5 text-xs text-stone-500">{perms.filter((p)=>selectedPermissionIds.has(p.id)).length}/{perms.length} enabled</p>
                        </div>
                        <button type="button" onClick={() => setGroup(perms, !allOn)} className="text-xs font-medium text-[#8a6722] underline underline-offset-4">{allOn ? "Clear group" : "Select group"}</button>
                      </div>
                      <div className="grid gap-2 p-4 sm:grid-cols-2">
                        {perms.map((permission) => {
                          const checked = selectedPermissionIds.has(permission.id);
                          return (
                            <label key={permission.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 transition ${checked ? "border-[#e6d8a8] bg-[#FBF8EF]" : "border-[#efe9df] bg-white hover:bg-[#FAF7F2]"}`}>
                              <input type="checkbox" checked={checked} onChange={() => togglePermission(permission)} className="mt-0.5 h-4 w-4 rounded border-[#d8d0c2] accent-[#C9A24B]" />
                              <span className="min-w-0">
                                <span className="block text-sm font-medium text-[#0A0A0A]">{permission.name}</span>
                                <span className="mt-0.5 block text-xs leading-5 text-stone-500">{permission.description || "No description."}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="text-sm text-stone-500">No roles found.</p>
          )}
        </section>
      </div>
    </div>
  );
}
