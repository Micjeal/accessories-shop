import { NextResponse } from "next/server";
import { getCurrentUser, hasPermission } from "@/lib/auth";
import { adminErrorResponse } from "@/lib/admin-api";
import { storeUploadedImage, validateImageFile, MAX_UPLOAD_BYTES } from "@/lib/uploads";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role.name === "CUSTOMER") {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (!hasPermission(user, "product:update") && !hasPermission(user, "settings:manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Image file is required." }, { status: 400 });
    }
    const validation = validateImageFile(file);
    if ("error" in validation) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "Image must be 5MB or smaller." }, { status: 400 });
    }

    const stored = await storeUploadedImage(file, bytes);
    return NextResponse.json({ url: stored.url, publicId: stored.publicId }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("Cloudinary") || message.includes("Image storage is not configured")) {
      return NextResponse.json({ error: message }, { status: 500 });
    }
    return adminErrorResponse(error, "Upload error");
  }
}
