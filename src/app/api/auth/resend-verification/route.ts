import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { getBaseUrl, sendAppEmail } from "@/lib/mailer";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = await rateLimit(`resend-verify:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.ok) return NextResponse.json({ error: "Too many requests. Please wait and try again." }, { status: 429 });

    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });

    const generic = { ok: true, message: "If an account needs verification, a new email has been sent." };
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true, isActive: true, emailVerifiedAt: true } });
    if (!user || !user.isActive || user.emailVerifiedAt) return NextResponse.json(generic);

    const token = randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await prisma.emailVerificationToken.create({ data: { userId: user.id, tokenHash, expiresAt } });
    const verifyUrl = `${getBaseUrl(request)}/verify-email?token=${encodeURIComponent(token)}`;
    await sendAppEmail({
      to: user.email,
      subject: "Verify your email",
      text: `Verify your Accessories Shop email address:\n\n${verifyUrl}\n\nThis link expires in 24 hours.`,
      html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#111"><h2 style="margin-bottom:8px">Verify your email</h2><p>Confirm your Accessories Shop email address.</p><p><a href="${verifyUrl}" style="display:inline-block;padding:12px 18px;background:#0A0A0A;color:#fff;text-decoration:none;border-radius:999px">Verify email</a></p><p style="font-size:12px;color:#666">${verifyUrl}</p></div>`,
    });

    return NextResponse.json(generic);
  } catch (error) {
    console.error("Resend verification error:", error);
    return NextResponse.json({ error: "Could not resend verification email." }, { status: 500 });
  }
}
