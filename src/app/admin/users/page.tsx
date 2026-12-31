import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatAdminDateTime } from "@/lib/admin";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { UserRowActions } from "@/components/admin/user-row-actions";

export const metadata: Metadata = {
  title: "Admin Users | Accessories Shop",
};

export const instant = false;

export default async function AdminUsersPage() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/admin/users");
  }
  if (user.role.name === "CUSTOMER") {
    return null;
  }
  if (!hasPermission(user, "user:view")) {
    return <AdminForbidden message="You need the user:view permission to view users." />;
  }

  const canUpdate = hasPermission(user, "user:update");
  const canManagePrivilegedRoles = hasPermission(user, "role:manage");

  // Never select passwordHash â€” only the fields the admin table needs.
  const [roles, users] = await Promise.all([
    prisma.role.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isActive: true,
        createdAt: true,
        role: { select: { id: true, name: true } },
      },
    }),
  ]);

  function initials(name: string) {
    return name.split(" ").filter(Boolean).slice(0,2).map(p=>p[0]?.toUpperCase() ?? "").join("") || "U";
  }

  const roleBadge = (roleName: string) => {
    const cls = roleName === "SUPER_ADMIN"
      ? "bg-amber-100 text-amber-800"
      : roleName === "ADMIN"
        ? "bg-sky-100 text-sky-800"
        : roleName === "CUSTOMER"
          ? "bg-stone-100 text-stone-700"
          : "bg-indigo-100 text-indigo-800";
    return (
      <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${cls}`}>
        {roleName.replaceAll("_", " ")}
      </span>
    );
  };

  const statusBadge = (active: boolean) => (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${active ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-red-500"}`} />
      {active ? "Active" : "Inactive"}
    </span>
  );

  return (
    <div>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Team &amp; accounts</p>
          <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A]">Users</h1>
          <p className="mt-2 text-sm text-stone-600">Manage account roles and access status.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:min-w-[220px]">
          <div className="rounded-2xl border border-[#e7e1d8] bg-white px-4 py-3 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Total</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-[#0A0A0A]">{users.length}</p>
          </div>
          <div className="rounded-2xl border border-[#e7e1d8] bg-white px-4 py-3 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">Active</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-[#0A0A0A]">{users.filter(u => u.isActive).length}</p>
          </div>
        </div>
      </header>

      {/* Mobile cards */}
      <div className="mt-6 grid gap-3 md:hidden">
        {users.map((row) => (
          <article key={row.id} data-user-id={row.id} className="rounded-2xl border border-[#e7e1d8] bg-white p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-semibold text-[#E7D39A]">
                {initials(row.name)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-medium text-[#0A0A0A]">{row.name}</p>
                  {row.id === user.id ? <span className="inline-flex rounded-full bg-[#f3ede3] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a6722]">You</span> : null}
                </div>
                <p className="mt-0.5 truncate text-sm text-stone-500">{row.email}</p>
                <p className="mt-1 text-xs text-stone-500">{row.phone ?? "No phone"}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {roleBadge(row.role.name)}
              {statusBadge(row.isActive)}
              <span className="ml-auto text-[11px] text-stone-500">{formatAdminDateTime(row.createdAt)}</span>
            </div>
            {canUpdate ? (
              <div className="mt-4 border-t border-[#efe9df] pt-4">
                <UserRowActions
                  key={`${row.id}-${row.role.id}-${row.isActive ? "1" : "0"}`}
                  userId={row.id}
                  userName={row.name}
                  roleId={row.role.id}
                  isActive={row.isActive}
                  roles={roles}
                  isSelf={row.id === user.id}
                  canManagePrivilegedRoles={canManagePrivilegedRoles}
                />
              </div>
            ) : null}
          </article>
        ))}
      </div>

      {/* Desktop table */}
      <div className="mt-6 hidden overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-[#FAF7F2] text-left text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
              <tr>
                <th className="px-5 py-4">User</th>
                <th className="px-5 py-4">Phone</th>
                <th className="px-5 py-4">Role</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Joined</th>
                {canUpdate ? <th className="px-5 py-4">Actions</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe9df]">
              {users.map((row) => (
                <tr key={row.id} data-user-id={row.id} className="align-middle transition-colors hover:bg-[#FCFAF6]">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-semibold text-[#E7D39A]">
                        {initials(row.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-medium text-[#0A0A0A]">{row.name}</p>
                          {row.id === user.id ? <span className="inline-flex rounded-full bg-[#f3ede3] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a6722]">You</span> : null}
                        </div>
                        <p className="truncate text-xs text-stone-500">{row.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-stone-600">{row.phone ?? "�"}</td>
                  <td className="px-5 py-4">{roleBadge(row.role.name)}</td>
                  <td className="px-5 py-4">{statusBadge(row.isActive)}</td>
                  <td className="whitespace-nowrap px-5 py-4 text-xs text-stone-500">{formatAdminDateTime(row.createdAt)}</td>
                  {canUpdate ? (
                    <td className="px-5 py-4 align-middle">
                      <UserRowActions
                        key={`${row.id}-${row.role.id}-${row.isActive ? "1" : "0"}`}
                        userId={row.id}
                        userName={row.name}
                        roleId={row.role.id}
                        isActive={row.isActive}
                        roles={roles}
                        isSelf={row.id === user.id}
                        canManagePrivilegedRoles={canManagePrivilegedRoles}
                      />
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
