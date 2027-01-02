import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/db";
import { AuthError, createSession, hashPassword } from "@/lib/auth";
import { getBaseUrl, sendAppEmail } from "@/lib/mailer";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9\s()-]{7,20}$/;

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = await rateLimit(`register:${ip}`, 10, 10 * 60 * 1000);
    if (!rl.ok) return NextResponse.json({ error: "Too many attempts. Please wait and try again." }, { status: 429 });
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

    // Create email verification token (best-effort email delivery).
    let emailVerificationSent = false;
    try {
      const token = randomBytes(32).toString("hex");
      const tokenHash = hashToken(token);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await prisma.emailVerificationToken.create({ data: { userId: user.id, tokenHash, expiresAt } });
      const verifyUrl = `${getBaseUrl(request)}/verify-email?token=${encodeURIComponent(token)}`;
      await sendAppEmail({
        to: user.email,
        subject: "Verify your email",
        text: `Verify your Accessories Shop email address:

${verifyUrl}

This link expires in 24 hours.`,
        html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#111"><h2 style="margin-bottom:8px">Verify your email</h2><p>Confirm your Accessories Shop email address.</p><p><a href="${verifyUrl}" style="display:inline-block;padding:12px 18px;background:#0A0A0A;color:#fff;text-decoration:none;border-radius:999px">Verify email</a></p><p>This link expires in 24 hours.</p><p style="font-size:12px;color:#666">${verifyUrl}</p></div>`,
      });
      emailVerificationSent = true;
    } catch (e) {
      console.error("Verification email send failed:", e);
    }

    await createSession(user.id);

    return NextResponse.json(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        isActive: user.isActive,
        emailVerified: false,
        emailVerificationSent,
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
