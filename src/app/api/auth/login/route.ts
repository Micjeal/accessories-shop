import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, createSession, verifyPassword } from "@/lib/auth";

const INVALID_CREDENTIALS = "Invalid email or password";

function invalidCredentials() {
  return NextResponse.json({ error: INVALID_CREDENTIALS }, { status: 401 });
}

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { email, password } = body as Record<string, unknown>;

    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 },
      );
    }

    const cleanEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isActive: true,
        passwordHash: true,
        role: {
          select: {
            id: true,
            name: true,
            permissions: {
              select: { permission: { select: { name: true } } },
            },
          },
        },
      },
    });

    // Same generic response whether the email is unknown, inactive, or the password is wrong.
    if (!user || !user.isActive) {
      return invalidCredentials();
    }

    const passwordValid = await verifyPassword(password, user.passwordHash);
    if (!passwordValid) {
      return invalidCredentials();
    }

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
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
