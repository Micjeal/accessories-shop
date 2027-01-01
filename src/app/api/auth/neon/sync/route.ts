import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { neonAuth } from "@/lib/neon-auth/server";

export async function POST() {
  try {
    const { data: session, error } = await neonAuth.getSession();
    if (error || !session?.user?.email) {
      return NextResponse.json({ error: "Not authenticated with Neon Auth." }, { status: 401 });
    }

    const email = session.user.email.trim().toLowerCase();
    const name = (session.user.name || email.split("@")[0] || "Customer").trim().slice(0, 100);
    const phone = typeof (session.user as any).phone === "string" ? (session.user as any).phone : null;

    let user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, phone: true, isActive: true, role: { select: { id: true, name: true, permissions: { select: { permission: { select: { name: true } } } } } } },
    });

    if (!user) {
      const customerRole = await prisma.role.findUnique({ where: { name: "CUSTOMER" }, select: { id: true, name: true } });
      if (!customerRole) {
        return NextResponse.json({ error: "Customer role is not configured." }, { status: 500 });
      }
      // Random unusable password hash for social/OTP-created accounts.
      const passwordHash = await bcrypt.hash(`neon:${crypto.randomUUID()}:${Date.now()}`, 12);
      user = await prisma.user.create({
        data: { name, email, phone, passwordHash, roleId: customerRole.id, isActive: true },
        select: { id: true, name: true, email: true, phone: true, isActive: true, role: { select: { id: true, name: true, permissions: { select: { permission: { select: { name: true } } } } } } },
      });
    }

    if (!user.isActive) {
      return NextResponse.json({ error: "This account is disabled." }, { status: 403 });
    }

    // If an existing staff/admin account signs in via Neon Auth, we still create our session
    // but we DO NOT elevate roles. Their existing role is preserved.

    await createSession(user.id);

    return NextResponse.json({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      isActive: user.isActive,
      role: { id: user.role.id, name: user.role.name },
      permissions: user.role.permissions.map((rp) => rp.permission.name).sort(),
    });
  } catch (error) {
    console.error("Neon auth sync error:", error);
    return NextResponse.json({ error: "Could not complete sign-in." }, { status: 500 });
  }
}
