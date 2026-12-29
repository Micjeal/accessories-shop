"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type UserRowRole = {
  id: string;
  name: string;
};

type UserRowActionsProps = {
  userId: string;
  userName: string;
  roleId: string;
  isActive: boolean;
  roles: UserRowRole[];
  isSelf: boolean;
  canManagePrivilegedRoles: boolean;
};

const selectClass =
  "h-9 w-full min-w-32 rounded-lg border border-[#d8d0c2] bg-white px-2.5 text-xs text-[#0A0A0A] outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500";

export function UserRowActions({
  userId,
  userName,
  roleId: initialRoleId,
  isActive: initialIsActive,
  roles,
  isSelf,
  canManagePrivilegedRoles,
}: UserRowActionsProps) {
  const router = useRouter();
  const [roleId, setRoleId] = useState(initialRoleId);
  const [isActive, setIsActive] = useState(initialIsActive);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (isSelf) {
    return (
      <span className="text-xs text-stone-500" title="You cannot change your own role or deactivate yourself">
        Current account
      </span>
    );
  }

  const currentRole = roles.find((role) => role.id === initialRoleId);
  const targetIsSuperAdmin = currentRole?.name === "SUPER_ADMIN";
  const locked = targetIsSuperAdmin && !canManagePrivilegedRoles;

  if (locked) {
    return (
      <span
        className="text-xs text-stone-500"
        title="Only a SUPER_ADMIN can edit a SUPER_ADMIN user"
      >
        SUPER_ADMIN only
      </span>
    );
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleId, isActive }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(typeof data?.error === "string" ? data.error : "Could not update user.");
        setSaving(false);
        return;
      }
      setSaved(true);
      setSaving(false);
      router.refresh();
    } catch {
      setError("Could not update user. Check your connection and try again.");
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`role-${userId}`}>
          Role for {userName}
        </label>
        <select
          id={`role-${userId}`}
          value={roleId}
          onChange={(event) => {
            setRoleId(event.target.value);
            setSaved(false);
          }}
          disabled={saving}
          className={selectClass}
        >
          {roles.map((role) => {
            const privileged = role.name === "SUPER_ADMIN" || role.name === "ADMIN";
            const disabled =
              !canManagePrivilegedRoles && privileged && role.id !== initialRoleId;
            return (
              <option key={role.id} value={role.id} disabled={disabled}>
                {role.name}
              </option>
            );
          })}
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs text-stone-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) => {
              setIsActive(event.target.checked);
              setSaved(false);
            }}
            disabled={saving}
            className="h-4 w-4 rounded border-[#d8d0c2] accent-[#C9A24B]"
          />
          Active
        </label>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex h-9 items-center justify-center rounded-lg bg-[#0A0A0A] px-3 text-xs font-medium text-white transition-colors hover:bg-[#2a2520] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {saved ? <span className="text-xs text-emerald-700">Saved</span> : null}
      </div>
      {error ? (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
