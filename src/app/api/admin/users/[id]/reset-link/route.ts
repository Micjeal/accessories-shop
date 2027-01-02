import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse } from "@/lib/admin-api";
import { AdminError } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { getBaseUrl, sendAppEmail } from "@/lib/mailer";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Admin-triggered password reset link. The admin never sees or sets the
 * customer's password — this only creates a reset token and emails the user
 * the standard forgot-password link. In non-production the link is also
 * returned so admins can copy it when SMTP is not configured.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePermission("user:update");
    const rl = await rateLimit(`admin-reset:${admin.id}`, 30, 60 * 60 * 1000);
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many reset links requested. Please wait." }, { status: 429 });
    }

    const { id } = await params;
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, name: true, isActive: true },
    });
    if (!user) throw new AdminError("User not found", 404);
    if (!user.isActive) throw new AdminError("Cannot send a reset link to an inactive account.", 400);

    const token = randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 45 * 60 * 1000);
    await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } });

    const resetUrl = `${getBaseUrl(request)}/reset-password?token=${encodeURIComponent(token)}`;
    const result = await sendAppEmail({
      to: user.email,
      subject: "Reset your password",
      text: `Hi ${user.name},\n\nA password reset was requested for your Accessories Shop account.\n\nReset link (expires in 45 minutes):\n${resetUrl}\n\nIf you didn't request this, you can ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#111"><h2 style="margin-bottom:8px">Reset your password</h2><p>Hi ${user.name}, a password reset was requested for your Accessories Shop account.</p><p><a href="${resetUrl}" style="display:inline-block;padding:12px 18px;background:#0A0A0A;color:#fff;text-decoration:none;border-radius:999px">Reset password</a></p><p>This link expires in 45 minutes. If you didn't request this, you can ignore this email.</p><p style="font-size:12px;color:#666">${resetUrl}</p></div>`,
    });

    return NextResponse.json({
      ok: true,
      emailed: result.delivered,
      ...(process.env.NODE_ENV !== "production" ? { resetUrl } : {}),
    });
  } catch (error) {
    return adminErrorResponse(error, "Admin reset link error");
  }
}
