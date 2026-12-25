import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { ListingInputError, parsePhotos, parseVehicleFields } from "@/lib/listingInput";
import { consumeRateLimit } from "@/lib/rateLimit";
import { getListingForEdit, updateListing } from "@/lib/repository";

export const runtime = "nodejs";

function jsonError(message: string, status = 400, field?: string) {
  return NextResponse.json({ error: message, field }, { status, headers: noStore });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) return jsonError("Sign in to edit this listing.", 401);
    const limit = await consumeRateLimit(request, "listings:edit", 60, 3600);
    if (!limit.allowed) return jsonError("Too many edits. Please try again later.", 429);
    const { id } = await params;
    const current = await getListingForEdit(session, id);
    if (!current) return jsonError("Listing not found, or you do not have access to it.", 404);
    if (Number(request.headers.get("content-length") || 0) > 4_500_000) return jsonError("Upload is too large. Keep new photos under 4 MB total.", 413, "photos");
    let data: FormData;
    try { data = await request.formData(); } catch { return jsonError("Invalid listing upload."); }
    const vehicle = parseVehicleFields(data, current.vehicle.type);
    const photos = await parsePhotos(data, 0);
    const photoOrder = String(data.get("photoOrder") || "").split(",").filter(Boolean);
    if (photoOrder.some((photoId) => !/^[a-zA-Z0-9.-]{2,80}$/.test(photoId))) return jsonError("Invalid photo order.", 400, "photos");
    const result = await updateListing(session, id, vehicle, photos, photoOrder);
    if (!result) return jsonError("Listing not found, or you do not have access to it.", 404);
    await logAudit({ actorUserId: session.subject, action: "listing.updated", entity: "listing", recordId: id, metadata: { review: result.review, newPhotos: photos.length } });
    return NextResponse.json({ ok: true, persisted: true, ...result }, { headers: noStore });
  } catch (error) {
    if (error instanceof ListingInputError) return jsonError(error.message, error.status, error.field);
    return apiError(error, "Your changes could not be saved. Please try again.");
  }
}
