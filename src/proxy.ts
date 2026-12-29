import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "session";

/**
 * Optimistic check only: redirects requests without a session cookie to /login.
 * No database calls or JWT verification here — real authorization happens
 * server-side in the admin layout and in API routes.
 */
export function proxy(request: NextRequest) {
  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (!hasSessionCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/account/:path*"],
};
