import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { getBaseUrl, sendAppEmail } from "@/lib/mailer";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function sendResetEmail(to: string, resetUrl: string) {
  await sendAppEmail({
    to,
    subject: "Reset your password",
    text: `We received a request to reset your Accessories Shop password.\n\nReset link (expires in 45 minutes):\n${resetUrl}\n\nIf you didn't request this, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#111"><h2 style="margin-bottom:8px">Reset your password</h2><p>We received a request to reset your Accessories Shop password.</p><p><a href="${resetUrl}" style="display:inline-block;padding:12px 18px;background:#0A0A0A;color:#fff;text-decoration:none;border-radius:999px">Reset password</a></p><p>This link expires in 45 minutes. If you didn't request this, you can ignore this email.</p><p style="font-size:12px;color:#666">${resetUrl}</p></div>`,
  });
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = await rateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.ok) return NextResponse.json({ error: "Too many requests. Please wait and try again." }, { status: 429 });
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const generic = { ok: true, message: "If an account exists for that email, a reset link has been sent." };

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, isActive: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(generic);
    }

    const token = randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 45 * 60 * 1000);

    await prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt },
    });

    const resetUrl = `${getBaseUrl(request)}/reset-password?token=${encodeURIComponent(token)}`;

    try {
      await sendResetEmail(user.email, resetUrl);
    } catch (sendError) {
      // Don't leave a token that can never be used if delivery failed.
      await prisma.passwordResetToken.deleteMany({ where: { tokenHash } }).catch(() => {});
      throw sendError;
    }

    return NextResponse.json(generic);
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json({ error: "Could not start password reset. Please try again." }, { status: 500 });
  }
}
