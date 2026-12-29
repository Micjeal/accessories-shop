import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth";
import { AdminError } from "@/lib/admin";

/**
 * Maps expected admin/auth errors (AuthError 401/403, AdminError 400/404/409)
 * to JSON responses. Unexpected errors are logged and hidden behind a generic 500.
 */
export function adminErrorResponse(error: unknown, context: string) {
  if (error instanceof AuthError || error instanceof AdminError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  const code = (error as { code?: string } | null)?.code;
  if (code === "P2025") {
    return NextResponse.json({ error: "Record not found" }, { status: 404 });
  }
  if (code === "P2002") {
    return NextResponse.json(
      { error: "A record with those unique details already exists" },
      { status: 409 },
    );
  }

  console.error(`${context}:`, error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

/** Parses the request body and requires a plain JSON object. */
export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new AdminError("Invalid JSON body", 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AdminError("Invalid request body", 400);
  }
  return body as Record<string, unknown>;
}
