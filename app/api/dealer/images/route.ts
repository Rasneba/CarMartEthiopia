import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { imageSignatureMatches } from "@/lib/listingInput";
import { consumeRateLimit } from "@/lib/rateLimit";
import { saveSellerImage } from "@/lib/repository";

export const runtime = "nodejs";
const maximumBytes = 2_000_000;
const jsonError = (error: string, status: number) => NextResponse.json({ error }, { status, headers: noStore });

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Sign in to manage dealership images.", 401);
    const limit = await consumeRateLimit(request, "dealer:images", 30, 3600);
    if (!limit.allowed) return jsonError("Too many image changes. Please try again later.", 429);
    if (Number(request.headers.get("content-length") || 0) > maximumBytes + 100_000) return jsonError("Images must be 2 MB or smaller.", 413);
    let data: FormData;
    try { data = await request.formData(); } catch { return jsonError("Invalid image upload.", 400); }
    const kind = String(data.get("kind") || "");
    if (kind !== "logo" && kind !== "cover") return jsonError("Choose a logo or a cover image.", 400);
    if (data.get("remove") === "true") {
      const removed = await saveSellerImage(session, kind, null);
      await logAudit({ actorUserId: session.subject, action: "dealer.image_removed", entity: "seller", recordId: removed.sellerId, metadata: { kind } });
      return NextResponse.json({ ok: true, url: null }, { headers: noStore });
    }
    const file = data.get("image");
    if (!file || typeof file === "string") return jsonError("Attach an image.", 400);
    const mimeType = file.type.toLowerCase();
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) return jsonError("Images must be JPEG, PNG, or WebP.", 415);
    if (!file.size || file.size > maximumBytes) return jsonError("Images must be 2 MB or smaller.", 413);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!imageSignatureMatches(bytes, mimeType)) return jsonError("The file does not match its declared image format.", 415);
    const saved = await saveSellerImage(session, kind, { mimeType, data: bytes });
    await logAudit({ actorUserId: session.subject, action: "dealer.image_updated", entity: "seller", recordId: saved.sellerId, metadata: { kind, size: bytes.byteLength } });
    return NextResponse.json({ ok: true, url: saved.url }, { status: 201, headers: noStore });
  } catch (error) {
    return apiError(error, "The image could not be saved.");
  }
}
