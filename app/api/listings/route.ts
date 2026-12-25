import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { getDealershipMembership } from "@/lib/dealerships";
import { ListingInputError, parsePhotos, parseVehicleFields } from "@/lib/listingInput";
import { createListing } from "@/lib/repository";
import { consumeRateLimit } from "@/lib/rateLimit";
import { logAudit } from "@/lib/audit";
import { cleanText, normalizeEmail } from "@/lib/validation";

export const runtime = "nodejs";

function jsonError(message: string, status = 400, field?: string) {
  return NextResponse.json({ error: message, field }, { status, headers: noStore });
}

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "listings:create", 30, 3600);
    if (!limit.allowed) return jsonError("Too many listing submission attempts. Please try again later.", 429);
    const session = await getSession();
    if (!session) return jsonError("Sign in with an individual seller or dealer account to submit a listing.", 401);
    const membership = await getDealershipMembership(session);
    if (!(session.role === "admin" || session.role === "dealer" || session.accountType === "individual_seller" || membership)) return jsonError("An individual seller or dealer account is required to submit a listing.", 403);
    if (Number(request.headers.get("content-length") || 0) > 4_500_000) return jsonError("Upload is too large. Keep compressed photos under 4 MB total.", 413);
    let data: FormData;
    try { data = await request.formData(); } catch { return jsonError("Invalid multipart listing upload."); }
    for (const field of ["sellerName", "phone", "email", "sellerType", "coverId"]) if (!String(data.get(field) || "").trim()) return jsonError(`Missing required field: ${field}`, 400, field);
    for (const [field, maximum] of Object.entries({ sellerName: 120, phone: 40, email: 120, coverId: 80 })) {
      if (String(data.get(field) || "").trim().length > maximum) return jsonError(`${field} is too long.`, 400, field);
    }
    const vehicle = parseVehicleFields(data);
    const priceUsdRaw = String(data.get("priceUsd") || "").trim();
    const priceUsd = priceUsdRaw ? Number(priceUsdRaw) : null;
    if (priceUsd !== null && (!Number.isSafeInteger(priceUsd) || priceUsd < 0)) return jsonError("Invalid USD reference price.");
    const sellerType = String(data.get("sellerType") || "");
    if (!["Private seller", "Dealership"].includes(sellerType)) return jsonError("Invalid seller type.");
    const email = normalizeEmail(data.get("email"));
    if (!/^\S+@\S+\.\S+$/.test(email)) return jsonError("Invalid seller email.", 400, "email");
    const phoneDigits = String(data.get("phone")).replace(/\D/g, "");
    if (phoneDigits.length < 7 || phoneDigits.length > 20) return jsonError("Invalid seller phone number.", 400, "phone");
    if (data.get("contactAuthorized") !== "true") return jsonError("Permission to store your contact details is required.", 403, "contactAuthorized");
    const coverId = String(data.get("coverId") || "");
    if (!/^[a-zA-Z0-9.-]{2,80}$/.test(coverId)) return jsonError("Invalid cover photo identifier.");
    const photos = await parsePhotos(data, 1);
    if (!photos.some((photo) => photo.clientId === coverId)) return jsonError("The selected cover photo is missing.");
    const result = await createListing(session, {
      ...vehicle, priceUsd, email, sellerName: cleanText(data.get("sellerName"), 120), phone: cleanText(data.get("phone"), 40),
      sellerType: sellerType as "Private seller" | "Dealership",
      ownershipEvidence: cleanText(data.get("ownershipEvidence"), 160) || undefined, inspectionDocuments: cleanText(data.get("inspectionDocuments"), 160) || undefined,
    }, photos, coverId, String(data.get("requestId") || ""));
    await logAudit({ actorUserId: session.subject, action: "listing.submitted", entity: "listing", recordId: result.id, metadata: { photoCount: result.photoCount, priceOnRequest: vehicle.priceOnRequest } });
    return NextResponse.json({ ok: true, persisted: true, retained: true, published: false, status: "Pending", moderationStatus: "Pending", lifecycleStatus: "Pending Review", ...result }, { status: 201, headers: noStore });
  } catch (error) {
    if (error instanceof ListingInputError) return jsonError(error.message, error.status, error.field);
    return apiError(error, "The listing and photos could not be saved. Your browser draft is still available.");
  }
}
