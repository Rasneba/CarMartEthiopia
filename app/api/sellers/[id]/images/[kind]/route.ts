import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { getSellerImage } from "@/lib/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  try {
    const { id, kind } = await params;
    if (!/^[a-zA-Z0-9-]{2,70}$/.test(id) || (kind !== "logo" && kind !== "cover")) return NextResponse.json({ error: "Image not found." }, { status: 404, headers: noStore });
    const image = await getSellerImage(id, kind, await getSession());
    if (!image) return NextResponse.json({ error: "Image not found." }, { status: 404, headers: noStore });
    return new NextResponse(Buffer.from(image.data), { headers: { "Content-Type": image.mime_type, "Content-Length": String(image.data.byteLength), "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    return apiError(error, "The image could not be loaded.");
  }
}
