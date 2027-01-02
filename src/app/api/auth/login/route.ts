import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, createSession, verifyPassword } from "@/lib/auth";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

const INVALID_CREDENTIALS = "Invalid email or password";
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

function invalidCredentials() {
  return NextResponse.json({ error: INVALID_CREDENTIALS }, { status: 401 });
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = await rateLimit(`login:${ip}`, 20, 10 * 60 * 1000);
    if (!rl.ok) return NextResponse.json({ error: "Too many login attempts. Please wait and try again." }, { status: 429 });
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

    // Per-account throttle so distributed IPs can't brute-force one mailbox.
    const emailRl = await rateLimit(`login:email:${cleanEmail}`, 10, 15 * 60 * 1000);
    if (!emailRl.ok) {
      return NextResponse.json(
        { error: "Too many login attempts for this account. Please wait and try again." },
        { status: 429 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isActive: true,
        passwordHash: true,
        failedLoginCount: true,
        loginLockedUntil: true,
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

    if (user.loginLockedUntil && user.loginLockedUntil.getTime() > Date.now()) {
      return NextResponse.json(
        { error: "This account is temporarily locked after too many failed attempts. Try again later or reset your password." },
        { status: 429 },
      );
    }

    const passwordValid = await verifyPassword(password, user.passwordHash);
    if (!passwordValid) {
      const failedCount = user.failedLoginCount + 1;
      const lockedUntil =
        failedCount >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCKOUT_MS) : null;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: failedCount,
          ...(lockedUntil ? { loginLockedUntil: lockedUntil } : {}),
        },
      });
      if (lockedUntil) {
        return NextResponse.json(
          { error: "Too many failed attempts. This account is locked for 15 minutes. You can reset your password to regain access sooner." },
          { status: 429 },
        );
      }
      return invalidCredentials();
    }

    // Successful login clears the failure counter and any lockout.
    if (user.failedLoginCount > 0 || user.loginLockedUntil) {
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: 0, loginLockedUntil: null },
      });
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
