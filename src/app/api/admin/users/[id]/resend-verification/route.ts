import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse } from "@/lib/admin-api";
import { AdminError } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { getBaseUrl, sendAppEmail } from "@/lib/mailer";
import { rateLimit } from "@/lib/rate-limit";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Admin-triggered verification email resend. No-op error if already verified. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requirePermission("user:update");
    const rl = await rateLimit(`admin-verify:${admin.id}`, 30, 60 * 60 * 1000);
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many verification emails requested. Please wait." }, { status: 429 });
    }

    const { id } = await params;
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, name: true, isActive: true, emailVerifiedAt: true },
    });
    if (!user) throw new AdminError("User not found", 404);
    if (!user.isActive) throw new AdminError("Cannot email an inactive account.", 400);
    if (user.emailVerifiedAt) throw new AdminError("This account's email is already verified.", 400);

    const token = randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await prisma.emailVerificationToken.create({ data: { userId: user.id, tokenHash, expiresAt } });

    const verifyUrl = `${getBaseUrl(request)}/verify-email?token=${encodeURIComponent(token)}`;
    const result = await sendAppEmail({
      to: user.email,
      subject: "Verify your email",
      text: `Hi ${user.name},\n\nPlease verify your Accessories Shop email address:\n\n${verifyUrl}\n\nThis link expires in 24 hours.`,
      html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#111"><h2 style="margin-bottom:8px">Verify your email</h2><p>Hi ${user.name}, please confirm your Accessories Shop email address.</p><p><a href="${verifyUrl}" style="display:inline-block;padding:12px 18px;background:#0A0A0A;color:#fff;text-decoration:none;border-radius:999px">Verify email</a></p><p style="font-size:12px;color:#666">${verifyUrl}</p></div>`,
    });

    return NextResponse.json({
      ok: true,
      emailed: result.delivered,
      ...(process.env.NODE_ENV !== "production" ? { verifyUrl } : {}),
    });
  } catch (error) {
    return adminErrorResponse(error, "Admin resend verification error");
  }
}
