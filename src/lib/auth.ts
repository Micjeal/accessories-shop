import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { prisma } from "@/lib/db";

const SESSION_COOKIE_NAME = "session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days
const BCRYPT_ROUNDS = 12;

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  role: {
    id: string;
    name: string;
  };
  permissions: string[];
};

export class AuthError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.trim().length === 0) {
    throw new Error(
      'AUTH_SECRET is not set. Add AUTH_SECRET="<your-secret>" to .env (see .env.example).',
    );
  }
  return new TextEncoder().encode(secret);
}

function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
    maxAge: SESSION_DURATION_SECONDS,
  };
}

// ---------------------------------------------------------------------------
// Password hashing
// ---------------------------------------------------------------------------

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ---------------------------------------------------------------------------
// Session (JWT in an httpOnly cookie)
// ---------------------------------------------------------------------------

export async function createSession(userId: string): Promise<void> {
  const secret = getAuthSecret();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_SECONDS * 1000);

  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(secret);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, sessionCookieOptions(expiresAt));
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    ...sessionCookieOptions(new Date(0)),
    maxAge: 0,
    expires: new Date(0),
  });
}

// ---------------------------------------------------------------------------
// Current user
// ---------------------------------------------------------------------------

export async function getCurrentUser(): Promise<SessionUser | null> {
  await connection();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  // Throws a clear error if AUTH_SECRET is missing.
  const secret = getAuthSecret();

  let userId: string;
  let tokenIssuedAt: number | null = null;
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || payload.sub.length === 0) {
      return null;
    }
    userId = payload.sub;
    tokenIssuedAt = typeof payload.iat === "number" ? payload.iat : null;
  } catch {
    return null;
  }

  return findSessionUserById(userId, tokenIssuedAt);
}

/**
 * Loads an active user with role + permission names, shaped for the session.
 * Returns null when the user does not exist or is inactive. Never selects passwordHash.
 */
export async function findSessionUserById(userId: string, tokenIssuedAt?: number | null): Promise<SessionUser | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      isActive: true,
      passwordChangedAt: true,
      role: {
        select: {
          id: true,
          name: true,
          permissions: {
            select: {
              permission: {
                select: { name: true },
              },
            },
          },
        },
      },
    },
  });

  if (!user || !user.isActive) return null;

  // Invalidate sessions issued before a password change/reset.
  if (user.passwordChangedAt && tokenIssuedAt) {
    const changedAtSeconds = Math.floor(user.passwordChangedAt.getTime() / 1000);
    if (tokenIssuedAt < changedAtSeconds) return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    isActive: user.isActive,
    role: {
      id: user.role.id,
      name: user.role.name,
    },
    permissions: user.role.permissions.map((rp) => rp.permission.name).sort(),
  };
}

// ---------------------------------------------------------------------------
// Authorization helpers
// ---------------------------------------------------------------------------

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Not authenticated", 401);
  }
  return user;
}

export function hasPermission(
  user: Pick<SessionUser, "permissions"> | null | undefined,
  permission: string,
): boolean {
  return Boolean(user?.permissions.includes(permission));
}

export async function requirePermission(permission: string): Promise<SessionUser> {
  const user = await requireUser();
  if (!hasPermission(user, permission)) {
    throw new AuthError(`Missing required permission: ${permission}`, 403);
  }
  return user;
}
