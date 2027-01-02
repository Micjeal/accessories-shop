import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse } from "@/lib/admin-api";

export async function GET() {
  try {
    await requirePermission("product:view");
    const images = await prisma.productImage.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { url: true },
      distinct: ["url"],
    });
    const urls = [...new Set(images.map((i) => i.url))].slice(0, 60);
    return NextResponse.json({ items: urls });
  } catch (error) {
    return adminErrorResponse(error, "admin.media");
  }
}
