import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, createSession, hashPassword } from "@/lib/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9\s()-]{7,20}$/;

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return badRequest("Invalid JSON body");
    }

    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return badRequest("Invalid request body");
    }

    const { name, email, phone, password } = body as Record<string, unknown>;

    if (typeof name !== "string" || name.trim().length < 2) {
      return badRequest("Name must be at least 2 characters");
    }
    const cleanName = name.trim();
    if (cleanName.length > 80) {
      return badRequest("Name must be at most 80 characters");
    }

    if (typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
      return badRequest("Enter a valid email address");
    }
    const cleanEmail = email.trim().toLowerCase();

    if (phone !== undefined && phone !== null && typeof phone !== "string") {
      return badRequest("Enter a valid phone number");
    }
    const cleanPhone = typeof phone === "string" ? phone.trim() : "";
    if (cleanPhone) {
      const digitCount = cleanPhone.replace(/\D/g, "").length;
      if (!PHONE_RE.test(cleanPhone) || digitCount < 7 || digitCount > 15) {
        return badRequest("Enter a valid phone number");
      }
    }

    if (typeof password !== "string" || password.length < 8) {
      return badRequest("Password must be at least 8 characters");
    }
    if (password.length > 72) {
      return badRequest("Password must be at most 72 characters");
    }

    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 },
      );
    }

    // Always assign CUSTOMER — any role sent by the client is ignored.
    const customerRole = await prisma.role.findUnique({
      where: { name: "CUSTOMER" },
      select: {
        id: true,
        name: true,
        permissions: {
          select: { permission: { select: { id: true, name: true } } },
        },
      },
    });
    if (!customerRole) {
      console.error("Register failed: CUSTOMER role is missing. Run `npx prisma db seed`.");
      return NextResponse.json({ error: "Registration is unavailable" }, { status: 500 });
    }

    const passwordHash = await hashPassword(password);

    let user;
    try {
      user = await prisma.user.create({
        data: {
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone || null,
          passwordHash,
          roleId: customerRole.id,
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          isActive: true,
        },
      });
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") {
        return NextResponse.json(
          { error: "An account with this email already exists" },
          { status: 409 },
        );
      }
      throw error;
    }

    await createSession(user.id);

    return NextResponse.json(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        isActive: user.isActive,
        role: { id: customerRole.id, name: customerRole.name },
        permissions: customerRole.permissions.map((rp) => rp.permission.name).sort(),
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Register error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
