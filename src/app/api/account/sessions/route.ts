import { NextResponse } from "next/server";
import { createSession, getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

/**
 * Session management for the stateless JWT cookie. "logout-others" bumps
 * passwordChangedAt (which invalidates every token issued before now) and then
 * issues a fresh session for the current device so it stays logged in.
 */
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });

    const body = await request.json().catch(() => null);
    const action = typeof body?.action === "string" ? body.action : "";
    if (action !== "logout-others") {
      return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordChangedAt: new Date() },
    });
    // Fresh token issued after the bump keeps this device signed in.
    await createSession(user.id);

    return NextResponse.json({ ok: true, message: "Other sessions have been signed out." });
  } catch (error) {
    console.error("Session management error:", error);
    return NextResponse.json({ error: "Could not update sessions." }, { status: 500 });
  }
}
