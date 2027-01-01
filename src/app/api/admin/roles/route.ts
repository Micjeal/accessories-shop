import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { AdminError } from "@/lib/admin";
import { requirePermission } from "@/lib/auth";

export async function GET() {
  try {
    await requirePermission("role:manage");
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

    return NextResponse.json({
      roles: roles.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        usersCount: r._count.users,
        permissions: r.permissions.map((p) => p.permission).sort((a, b) => a.name.localeCompare(b.name)),
      })),
      permissions,
    });
  } catch (error) {
    return adminErrorResponse(error, "List roles error");
  }
}

export async function POST(request: Request) {
  try {
    await requirePermission("role:manage");
    const body = await readJsonObject(request);
    const name = typeof body.name === "string" ? body.name.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_") : "";
    const description = typeof body.description === "string" ? body.description.trim() : null;
    const permissionIds = Array.isArray(body.permissionIds) ? body.permissionIds.filter((x): x is string => typeof x === "string") : [];

    if (!name || name.length < 2) throw new AdminError("Role name is required.", 400);
    if (name === "SUPER_ADMIN") throw new AdminError("SUPER_ADMIN is reserved.", 400);

    const existing = await prisma.role.findUnique({ where: { name }, select: { id: true } });
    if (existing) throw new AdminError("A role with this name already exists.", 409);

    const perms = permissionIds.length
      ? await prisma.permission.findMany({ where: { id: { in: permissionIds } }, select: { id: true } })
      : [];
    if (perms.length !== new Set(permissionIds).size) throw new AdminError("One or more permissions are invalid.", 400);

    const role = await prisma.role.create({
      data: {
        name,
        description: description || null,
        permissions: { create: perms.map((p) => ({ permissionId: p.id })) },
      },
      select: {
        id: true, name: true, description: true,
        _count: { select: { users: true } },
        permissions: { select: { permission: { select: { id: true, name: true, description: true } } } },
      },
    });

    return NextResponse.json({
      role: {
        id: role.id,
        name: role.name,
        description: role.description,
        usersCount: role._count.users,
        permissions: role.permissions.map((p) => p.permission).sort((a,b)=>a.name.localeCompare(b.name)),
      },
    }, { status: 201 });
  } catch (error) {
    return adminErrorResponse(error, "Create role error");
  }
}
