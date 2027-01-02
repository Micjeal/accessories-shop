import nodemailer from "nodemailer";

export function smtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER && process.env.SMTP_PASS && (process.env.EMAIL_FROM || process.env.SMTP_FROM));
}

export function getBaseUrl(request?: Request) {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (env) return env.replace(/\/+$/, "");
  if (request) return new URL(request.url).origin;
  return "http://localhost:3000";
}

export async function sendAppEmail({ to, subject, text, html }: { to: string; subject: string; text: string; html: string }) {
  const from = (process.env.EMAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || "").trim();

  if (smtpConfigured()) {
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = String(process.env.SMTP_SECURE || "").toLowerCase() === "true" || port === 465;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await transporter.sendMail({ from, to, subject, text, html });
    return { delivered: true as const };
  }

  if (process.env.NODE_ENV !== "production") {
    console.log(`[email:${subject}] to=${to}\n${text}`);
    return { delivered: false as const, devLogged: true as const };
  }

  throw new Error("Email is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM.");
}
