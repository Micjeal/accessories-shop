import { NextResponse } from "next/server";
import { hasPermission, requirePermission } from "@/lib/auth";
import { AdminError } from "@/lib/admin";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { prisma } from "@/lib/db";

type RouteParams = { params: Promise<{ id: string }> };

const PRIVILEGED_ROLE_NAMES = new Set(["SUPER_ADMIN", "ADMIN"]);

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const actor = await requirePermission("user:update");
    const { id } = await params;
    const body = await readJsonObject(request);

    let roleIdInput: string | undefined;
    let roleNameInput: string | undefined;

    if (body.roleId !== undefined) {
      if (typeof body.roleId !== "string" || body.roleId.trim().length === 0) {
        throw new AdminError("roleId must be a non-empty string", 400);
      }
      roleIdInput = body.roleId.trim();
    } else if (body.role !== undefined) {
      if (typeof body.role !== "string" || body.role.trim().length === 0) {
        throw new AdminError("role must be a non-empty string", 400);
      }
      roleNameInput = body.role.trim().toUpperCase();
    }

    let isActiveInput: boolean | undefined;
    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        throw new AdminError("isActive must be true or false", 400);
      }
      isActiveInput = body.isActive;
    }

    if (roleIdInput === undefined && roleNameInput === undefined && isActiveInput === undefined) {
      throw new AdminError("Provide a role or isActive value to update", 400);
    }

    const actorCanManagePrivilegedRoles = hasPermission(actor, "role:manage");

    const updated = await prisma.$transaction(
      async (tx) => {
        const target = await tx.user.findUnique({
          where: { id },
          select: {
            id: true,
            name: true,
            isActive: true,
            role: { select: { id: true, name: true } },
          },
        });
        if (!target) {
          throw new AdminError("User not found", 404);
        }

        // Only SUPER_ADMIN (role:manage) may edit a SUPER_ADMIN account.
        if (target.role.name === "SUPER_ADMIN" && !actorCanManagePrivilegedRoles) {
          throw new AdminError("Only a SUPER_ADMIN can edit a SUPER_ADMIN user.", 403);
        }

        let newRole = target.role;
        if (roleIdInput !== undefined || roleNameInput !== undefined) {
          const role = roleIdInput
            ? await tx.role.findUnique({ where: { id: roleIdInput } })
            : await tx.role.findUnique({ where: { name: roleNameInput } });

          if (!role) {
            throw new AdminError("Role not found", 400);
          }

          if (
            role.id !== target.role.id &&
            !actorCanManagePrivilegedRoles &&
            PRIVILEGED_ROLE_NAMES.has(role.name)
          ) {
            throw new AdminError(
              "Only a SUPER_ADMIN can assign the ADMIN or SUPER_ADMIN role.",
              403,
            );
          }

          newRole = { id: role.id, name: role.name };
        }

        const nextIsActive = isActiveInput ?? target.isActive;
        const roleChanged = newRole.id !== target.role.id;

        // Prevent removing the last active SUPER_ADMIN (demotion or deactivation).
        const targetIsActiveSuperAdmin =
          target.role.name === "SUPER_ADMIN" && target.isActive;
        const willRemainActiveSuperAdmin =
          newRole.name === "SUPER_ADMIN" && nextIsActive;
        if (targetIsActiveSuperAdmin && !willRemainActiveSuperAdmin) {
          const otherActiveSuperAdmins = await tx.user.count({
            where: {
              id: { not: target.id },
              isActive: true,
              role: { name: "SUPER_ADMIN" },
            },
          });
          if (otherActiveSuperAdmins === 0) {
            throw new AdminError("You cannot remove the last active SUPER_ADMIN.", 400);
          }
        }

        // Prevent self-demotion and self-deactivation.
        if (actor.id === target.id) {
          if (roleChanged) {
            throw new AdminError("You cannot change your own role.", 400);
          }
          if (target.isActive && !nextIsActive) {
            throw new AdminError("You cannot deactivate your own account.", 400);
          }
        }

        const data: { roleId?: string; isActive?: boolean } = {};
        if (roleChanged) data.roleId = newRole.id;
        if (nextIsActive !== target.isActive) data.isActive = nextIsActive;

        if (Object.keys(data).length > 0) {
          await tx.user.update({ where: { id: target.id }, data });
        }

        // Explicit select: passwordHash is never read or returned.
        return tx.user.findUniqueOrThrow({
          where: { id: target.id },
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
        });
      },
      { timeout: 30000 },
    );

    return NextResponse.json({ user: updated });
  } catch (error) {
    return adminErrorResponse(error, "Update user error");
  }
}
