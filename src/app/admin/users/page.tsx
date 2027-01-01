import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { UsersManager } from "@/components/admin/users-manager";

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

  const canCreate = hasPermission(user, "user:create");
  const canUpdate = hasPermission(user, "user:update");
  const canDelete = hasPermission(user, "user:delete");
  const canManagePrivilegedRoles = hasPermission(user, "role:manage");

  const [roles, users] = await Promise.all([
    prisma.role.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({
      where: { role: { name: { not: "CUSTOMER" } } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        role: { select: { id: true, name: true } },
      },
    }),
  ]);

  return (
    <UsersManager
      users={users}
      roles={roles.filter((r) => r.name !== "CUSTOMER")}
      currentUserId={user.id}
      canCreate={canCreate}
      canUpdate={canUpdate}
      canDelete={canDelete}
      canManagePrivilegedRoles={canManagePrivilegedRoles}
      scope="staff"
    />
  );
}
