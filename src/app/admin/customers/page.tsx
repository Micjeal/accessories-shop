import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { UsersManager } from "@/components/admin/users-manager";

export const metadata: Metadata = {
  title: "Admin Customers | Accessories Shop",
};

export const instant = false;

export default async function AdminCustomersPage() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/admin/customers");
  }
  if (user.role.name === "CUSTOMER") {
    return null;
  }
  if (!hasPermission(user, "user:view")) {
    return <AdminForbidden message="You need the user:view permission to view customers." />;
  }

  const canUpdate = hasPermission(user, "user:update");
  const canDelete = hasPermission(user, "user:delete");

  const [roles, users] = await Promise.all([
    prisma.role.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({
      where: { role: { name: "CUSTOMER" } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isActive: true,
        emailVerifiedAt: true,
        createdAt: true,
        updatedAt: true,
        role: { select: { id: true, name: true } },
        _count: { select: { orders: true } },
      },
    }),
  ]);

  return (
    <UsersManager
      users={users.map((u) => ({ ...u, orderCount: u._count.orders }))}
      roles={roles}
      currentUserId={user.id}
      canCreate={false}
      canUpdate={canUpdate}
      canDelete={canDelete}
      canManagePrivilegedRoles={false}
      scope="customers"
    />
  );
}
