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

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please log in to leave a review." }, { status: 401 });
    }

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

    const productId = typeof record.productId === "string" ? record.productId.trim() : "";
    if (!productId) throw new ReviewError("Product is required.", 400);

    const rating = parseRating(record.rating);
    const title = parseTitle(record.title);
    const comment = parseComment(record.comment);

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, isActive: true },
    });
    if (!product || !product.isActive) {
      throw new ReviewError("Product not found.", 404);
    }

    const existing = await prisma.review.findUnique({
      where: { userId_productId: { userId: user.id, productId } },
      select: { id: true },
    });
    if (existing) {
      throw new ReviewError("You have already reviewed this product. You can edit your existing review.", 409);
    }

    const verifiedOrderId = await findVerifiedOrderId(user.id, productId);

    const review = await prisma.review.create({
      data: {
        productId,
        userId: user.id,
        orderId: verifiedOrderId,
        rating,
        title,
        comment,
        status: "PENDING",
      },
      select: {
        id: true,
        productId: true,
        rating: true,
        title: true,
        comment: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    if (error instanceof ReviewError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Create review error:", error);
    return NextResponse.json({ error: "Could not submit review." }, { status: 500 });
  }
}
