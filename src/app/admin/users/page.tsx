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

  return (
    <div>
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#8a6722]">
          Team &amp; accounts
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0A0A0A] sm:text-3xl">
          Users
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          {users.length} {users.length === 1 ? "user" : "users"}. Roles and active status can
          be updated by users with the user:update permission.
        </p>
      </header>

      <div className="mt-6 overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#e7e1d8] text-sm">
            <thead className="bg-[#FAF7F2] text-left text-xs uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Created</th>
                {canUpdate ? <th className="px-4 py-3 font-medium">Actions</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe9df]">
              {users.map((row) => (
                <tr key={row.id} data-user-id={row.id} className="hover:bg-[#FAF7F2]">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#0A0A0A]">{row.name}</p>
                    {row.id === user.id ? (
                      <span className="text-[11px] text-stone-500">You</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-stone-600">{row.email}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-stone-600">
                    {row.phone ?? "â€”"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        row.role.name === "SUPER_ADMIN"
                          ? "bg-amber-100 text-amber-800"
                          : row.role.name === "ADMIN"
                            ? "bg-sky-100 text-sky-800"
                            : row.role.name === "CUSTOMER"
                              ? "bg-stone-100 text-stone-700"
                              : "bg-indigo-100 text-indigo-800"
                      }`}
                    >
                      {row.role.name}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        row.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {row.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-500">
                    {formatAdminDateTime(row.createdAt)}
                  </td>
                  {canUpdate ? (
                    <td className="px-4 py-3 align-top">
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

