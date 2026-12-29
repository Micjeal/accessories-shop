import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

class ReviewError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function parseRating(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 5) {
    throw new ReviewError("Rating must be a whole number from 1 to 5.", 400);
  }
  return value;
}

function parseTitle(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new ReviewError("Title must be text.", 400);
  const t = value.trim();
  if (!t) return null;
  if (t.length > 100) throw new ReviewError("Title must be 100 characters or less.", 400);
  return t;
}

function parseComment(value: unknown): string {
  if (typeof value !== "string") throw new ReviewError("Comment is required.", 400);
  const t = value.trim();
  if (t.length < 10 || t.length > 1000) {
    throw new ReviewError("Comment must be between 10 and 1000 characters.", 400);
  }
  return t;
}

async function findVerifiedOrderId(userId: string, productId: string): Promise<string | null> {
  const order = await prisma.order.findFirst({
    where: {
      userId,
      items: { some: { productId } },
      OR: [{ paymentStatus: "PAID" }, { status: "DELIVERED" }],
    },
    select: { id: true },
    orderBy: { createdAt: "desc" },
  });
  return order?.id ?? null;
}

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please log in." }, { status: 401 });
    }

    const { id } = await params;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const record = body as Record<string, unknown>;

    const rating = parseRating(record.rating);
    const title = parseTitle(record.title);
    const comment = parseComment(record.comment);

    const existing = await prisma.review.findUnique({
      where: { id },
      select: { id: true, userId: true, productId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Review not found." }, { status: 404 });
    }
    if (existing.userId !== user.id) {
      return NextResponse.json({ error: "You can only edit your own review." }, { status: 403 });
    }

    const verifiedOrderId = await findVerifiedOrderId(user.id, existing.productId);

    const review = await prisma.review.update({
      where: { id },
      data: {
        rating,
        title,
        comment,
        status: "PENDING", // edit resets to PENDING
        orderId: verifiedOrderId,
      },
      select: {
        id: true,
        productId: true,
        rating: true,
        title: true,
        comment: true,
        status: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ review });
  } catch (error) {
    if (error instanceof ReviewError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Update review error:", error);
    return NextResponse.json({ error: "Could not update review." }, { status: 500 });
  }
}
