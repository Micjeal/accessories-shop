import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { adminErrorResponse, readJsonObject } from "@/lib/admin-api";
import { prisma } from "@/lib/db";
import { parseBannerInput } from "@/lib/admin-banner-input";

export async function POST(request: Request) {
  try {
    await requirePermission("marketing:manage");
    const body = await readJsonObject(request);
    const data = parseBannerInput(body);
    const banner = await prisma.banner.create({ data });
    revalidateTag("catalog", "max");
    return NextResponse.json({ banner }, { status: 201 });
  } catch (error) {
    return adminErrorResponse(error, "Create banner error");
  }
}
