import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { AdminError } from "@/lib/admin";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { prisma } from "@/lib/db";

type RouteParams = { params: Promise<{ id: string }> };

async function requireCustomer(id: string) {
  const customer = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: { select: { name: true } } },
  });
  if (!customer || customer.role.name !== "CUSTOMER") {
    throw new AdminError("Customer not found", 404);
  }
  return customer;
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    await requirePermission("user:view");
    const { id } = await params;
    await requireCustomer(id);
    const notes = await prisma.customerNote.findMany({
      where: { customerId: id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        note: true,
        createdAt: true,
        author: { select: { name: true, email: true } },
      },
    });
    return NextResponse.json({ items: notes });
  } catch (error) {
    return adminErrorResponse(error, "Customer notes list error");
  }
}

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const admin = await requirePermission("user:update");
    const { id } = await params;
    await requireCustomer(id);
    const body = await readJsonObject(request);
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (!note) throw new AdminError("Note text is required", 400);
    if (note.length > 2000) throw new AdminError("Note must be at most 2000 characters", 400);

    const created = await prisma.customerNote.create({
      data: { customerId: id, authorId: admin.id, note },
      select: {
        id: true,
        note: true,
        createdAt: true,
        author: { select: { name: true, email: true } },
      },
    });
    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    return adminErrorResponse(error, "Customer note create error");
  }
}
