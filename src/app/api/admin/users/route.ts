import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { hasPermission, requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { AdminError } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { normalizeUgandaPhone } from "@/lib/phone";

const PRIVILEGED_ROLE_NAMES = new Set(["SUPER_ADMIN", "ADMIN"]);

export async function GET(request: Request) {
  try {
    await requirePermission("user:view");
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get("scope");
    const where =
      scope === "customers"
        ? { role: { name: "CUSTOMER" as const } }
        : scope === "staff"
          ? { role: { name: { not: "CUSTOMER" as const } } }
          : undefined;

    const [roles, users] = await Promise.all([
      prisma.role.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, email: true, phone: true, isActive: true, createdAt: true, updatedAt: true, role: { select: { id: true, name: true } } },
      }),
    ]);
    return NextResponse.json({ users, roles });
  } catch (error) {
    return adminErrorResponse(error, "List users error");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("user:create");
    const body = await readJsonObject(request);
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phoneRaw = typeof body.phone === "string" ? body.phone.trim() : "";
    const phone = phoneRaw ? normalizeUgandaPhone(phoneRaw) : null;
    const password = typeof body.password === "string" ? body.password : "";
    const roleId = typeof body.roleId === "string" ? body.roleId.trim() : "";
    const isActive = typeof body.isActive === "boolean" ? body.isActive : true;

    if (!name) throw new AdminError("Name is required.", 400);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AdminError("A valid email is required.", 400);
    if (phoneRaw && !phone) throw new AdminError("Enter a valid Uganda phone number.", 400);
    if (!password || password.length < 8) throw new AdminError("Password must be at least 8 characters.", 400);
    if (!roleId) throw new AdminError("Role is required.", 400);

    const role = await prisma.role.findUnique({ where: { id: roleId }, select: { id: true, name: true } });
    if (!role) throw new AdminError("Role not found.", 400);

    const actorCanManagePrivilegedRoles = hasPermission(actor, "role:manage");
    if (!actorCanManagePrivilegedRoles && PRIVILEGED_ROLE_NAMES.has(role.name)) {
      throw new AdminError("Only a SUPER_ADMIN can assign the ADMIN or SUPER_ADMIN role.", 403);
    }

    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) throw new AdminError("A user with this email already exists.", 409);

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { name, email, phone, passwordHash, roleId: role.id, isActive },
      select: { id: true, name: true, email: true, phone: true, isActive: true, createdAt: true, updatedAt: true, role: { select: { id: true, name: true } } },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return adminErrorResponse(error, "Create user error");
  }
}
