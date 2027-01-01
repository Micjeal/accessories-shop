import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { RolesManager } from "@/components/admin/roles-manager";

export const metadata: Metadata = { title: "Admin Roles | Accessories Shop" };
export const instant = false;

export default async function AdminRolesPage() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/roles");
  if (user.role.name === "CUSTOMER") return null;
  if (!hasPermission(user, "role:manage")) {
    return <AdminForbidden message="You need the role:manage permission to manage roles and permissions." />;
  }

  const [roles, permissions] = await Promise.all([
    prisma.role.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        _count: { select: { users: true } },
        permissions: { select: { permission: { select: { id: true, name: true, description: true } } } },
      },
    }),
    prisma.permission.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, description: true } }),
  ]);

  return (
    <RolesManager
      initialRoles={roles.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        usersCount: r._count.users,
        permissions: r.permissions.map((p) => p.permission).sort((a, b) => a.name.localeCompare(b.name)),
      }))}
      permissions={permissions}
    />
  );
}
