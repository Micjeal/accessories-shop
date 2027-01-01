import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { AdminError } from "@/lib/admin";
import { requirePermission } from "@/lib/auth";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    await requirePermission("role:manage");
    const { id } = await params;
    const body = await readJsonObject(request);

    const role = await prisma.role.findUnique({
      where: { id },
      select: { id: true, name: true, description: true },
    });
    if (!role) throw new AdminError("Role not found.", 404);

    const description = typeof body.description === "string" ? body.description.trim() : role.description;
    const permissionIds = Array.isArray(body.permissionIds)
      ? body.permissionIds.filter((x): x is string => typeof x === "string")
      : null;

    // Safety: don't allow removing role:manage from SUPER_ADMIN accidentally through this simple UI.
    if (role.name === "SUPER_ADMIN" && permissionIds) {
      const perms = await prisma.permission.findMany({ where: { id: { in: permissionIds } }, select: { name: true } });
      if (!perms.some((p) => p.name === "role:manage")) {
        throw new AdminError("SUPER_ADMIN must keep the role:manage permission.", 400);
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.role.update({ where: { id: role.id }, data: { description: description || null } });

      if (permissionIds) {
        const unique = [...new Set(permissionIds)];
        const perms = unique.length
          ? await tx.permission.findMany({ where: { id: { in: unique } }, select: { id: true } })
          : [];
        if (perms.length !== unique.length) throw new AdminError("One or more permissions are invalid.", 400);

        await tx.rolePermission.deleteMany({ where: { roleId: role.id, permissionId: { notIn: unique } } });
        const existing = await tx.rolePermission.findMany({ where: { roleId: role.id }, select: { permissionId: true } });
        const existingSet = new Set(existing.map((x) => x.permissionId));
        for (const p of perms) {
          if (!existingSet.has(p.id)) {
            await tx.rolePermission.create({ data: { roleId: role.id, permissionId: p.id } });
          }
        }
      }

      return tx.role.findUniqueOrThrow({
        where: { id: role.id },
        select: {
          id: true, name: true, description: true,
          _count: { select: { users: true } },
          permissions: { select: { permission: { select: { id: true, name: true, description: true } } } },
        },
      });
    });

    return NextResponse.json({
      role: {
        id: updated.id,
        name: updated.name,
        description: updated.description,
        usersCount: updated._count.users,
        permissions: updated.permissions.map((p) => p.permission).sort((a,b)=>a.name.localeCompare(b.name)),
      },
    });
  } catch (error) {
    return adminErrorResponse(error, "Update role error");
  }
}
