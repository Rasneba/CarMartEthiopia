import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getAuthorizedPhoto, deleteListingPhoto } from "@/lib/repository";
import { apiError, noStore } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { consumeRateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; photoId: string }> }) {
  const { id, photoId } = await params;
  if (!/^[a-zA-Z0-9-]{2,70}$/.test(id) || !/^[a-zA-Z0-9-]{2,70}$/.test(photoId)) return new NextResponse("Not found", { status: 404 });
  const actor = await getSession();
  const photo = await getAuthorizedPhoto(id, photoId, actor);
  if (!photo) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(Buffer.from(photo.data), {
    headers: {
      "Content-Type": photo.mime_type,
      "Content-Length": String(photo.data.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string; photoId: string }> }) {
  try {
    const limit = await consumeRateLimit(request, "photos:delete", 60, 900);
    if (!limit.allowed) return NextResponse.json({ error: "Too many photo changes. Please slow down." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sign in to manage listing photos." }, { status: 401, headers: noStore });
    const { id, photoId } = await params;
    if (!/^[a-zA-Z0-9-]{2,70}$/.test(id) || !/^[a-zA-Z0-9-]{2,70}$/.test(photoId)) return NextResponse.json({ error: "Invalid photo reference." }, { status: 400, headers: noStore });
    const result = await deleteListingPhoto(session, id, photoId);
    if (!result) return NextResponse.json({ error: "Listing or photo not found." }, { status: 404, headers: noStore });
    await logAudit({ actorUserId: session.subject, action: "listing.photo_deleted", entity: "listing", recordId: id, metadata: { photoId } });
    return NextResponse.json({ persisted: true, ...result }, { headers: noStore });
  } catch (error) {
    return apiError(error, "The photo could not be deleted.");
  }
}
