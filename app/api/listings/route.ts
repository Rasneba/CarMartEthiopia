import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { getDealershipMembership } from "@/lib/dealerships";
import { createListing, type NewListingPhoto } from "@/lib/repository";
import { consumeRateLimit } from "@/lib/rateLimit";
import { logAudit } from "@/lib/audit";
import { cleanText, normalizeEmail } from "@/lib/validation";

export const runtime = "nodejs";
const maximumTotalBytes = 4_000_000;

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: noStore });
}

function signatureMatches(data: Uint8Array, mimeType: string) {
  if (mimeType === "image/jpeg") return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (mimeType === "image/png") return data.length >= 8 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47 && data[4] === 0x0d && data[5] === 0x0a && data[6] === 0x1a && data[7] === 0x0a;
  if (mimeType === "image/webp") return String.fromCharCode(...data.slice(0, 4)) === "RIFF" && String.fromCharCode(...data.slice(8, 12)) === "WEBP";
  return false;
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
    const required = ["brand", "model", "year", "mileage", "type", "condition", "transmission", "fuel", "drivetrain", "engine", "color", "seats", "description", "location", "sellerName", "phone", "email", "sellerType", "coverId"];
    for (const field of required) if (!String(data.get(field) || "").trim()) return jsonError(`Missing required field: ${field}`);
    const priceOnRequest = String(data.get("priceOnRequest") || "").toLowerCase() === "true";
    if (!priceOnRequest && !String(data.get("price") || "").trim()) return jsonError("Missing required field: price");
    for (const [field, maximum] of Object.entries({ brand: 80, model: 100, trim: 80, transmission: 60, fuel: 60, drivetrain: 60, engine: 120, color: 80, interiorColor: 80, location: 160, sellerName: 120, phone: 40, email: 120, coverId: 80, importStatus: 120, registrationStatus: 120, ownershipEvidence: 160, inspectionDocuments: 160 })) {
      if (String(data.get(field) || "").trim().length > maximum) return jsonError(`${field} is too long.`);
    }
    const year = Number(data.get("year"));
    const mileage = Number(data.get("mileage"));
    const price = priceOnRequest ? null : Number(data.get("price"));
    const priceUsdRaw = String(data.get("priceUsd") || "").trim();
    const priceUsd = priceUsdRaw ? Number(priceUsdRaw) : null;
    const seats = Number(data.get("seats"));
    const description = cleanText(data.get("description"), 1000);
    const type = String(data.get("type") || "");
    const condition = String(data.get("condition") || "");
    const sellerType = String(data.get("sellerType") || "");
    if (!Number.isInteger(year) || year < 1990 || year > new Date().getFullYear() + 1) return jsonError("Invalid vehicle year.");
    if (!Number.isSafeInteger(mileage) || mileage < 0) return jsonError("Invalid mileage.");
    if (!priceOnRequest && (!Number.isSafeInteger(price) || Number(price) < 1000)) return jsonError("Invalid price.");
    if (priceUsd !== null && (!Number.isSafeInteger(priceUsd) || priceUsd < 0)) return jsonError("Invalid USD reference price.");
    if (!Number.isInteger(seats) || seats < 1 || seats > 12) return jsonError("Invalid seat count.");
    if (!["SUV", "Sedan", "Coupe", "Electric", "Pickup"].includes(type)) return jsonError("Invalid vehicle type.");
    if (!["New", "Used", "Certified pre-owned"].includes(condition)) return jsonError("Invalid vehicle condition.");
    if (!["Private seller", "Dealership"].includes(sellerType)) return jsonError("Invalid seller type.");
    if (description.length < 20 || description.length > 1000) return jsonError("Description must contain 20-1,000 characters.");
    const email = normalizeEmail(data.get("email"));
    if (!/^\S+@\S+\.\S+$/.test(email)) return jsonError("Invalid seller email.");
    const phoneDigits = String(data.get("phone")).replace(/\D/g, "");
    if (phoneDigits.length < 7 || phoneDigits.length > 20) return jsonError("Invalid seller phone number.");
    if (data.get("contactAuthorized") !== "true") return jsonError("Private contact-storage authorization is required.", 403);
    const coverId = String(data.get("coverId") || "");
    if (!/^[a-zA-Z0-9.-]{2,80}$/.test(coverId)) return jsonError("Invalid cover photo identifier.");
    const files = data.getAll("photos").filter((value): value is File => typeof File !== "undefined" && value instanceof File);
    if (files.length < 1 || files.length > 8) return jsonError("Attach between one and eight photos.");
    if (files.reduce((total, file) => total + file.size, 0) > maximumTotalBytes) return jsonError("Compressed photos must total 4 MB or less.", 413);
    const photos: NewListingPhoto[] = [];
    const clientIds = new Set<string>();
    for (const photo of files) {
      const mimeType = photo.type.toLowerCase();
      if (!["image/webp", "image/jpeg", "image/png"].includes(mimeType)) return jsonError("Every photo must be WebP, JPEG, or PNG.", 415);
      if (photo.size === 0 || photo.size > 2.5 * 1024 * 1024) return jsonError(`${photo.name} exceeds the 2.5 MB compressed-photo limit.`, 413);
      const clientId = photo.name.replace(/\.[^/.]+$/, "");
      if (!/^[a-zA-Z0-9.-]{2,80}$/.test(clientId) || clientIds.has(clientId)) return jsonError("Photo identifiers must be unique and valid.");
      clientIds.add(clientId);
      const bytes = new Uint8Array(await photo.arrayBuffer());
      if (!signatureMatches(bytes, mimeType)) return jsonError(`${photo.name} does not match its declared image format.`, 415);
      photos.push({ clientId, mimeType, data: bytes });
    }
    if (!clientIds.has(coverId)) return jsonError("The selected cover photo is missing.");
    const features = String(data.get("features") || "").split(",").map((feature) => feature.trim()).filter(Boolean).slice(0, 30);
    if (features.some((feature) => feature.length > 120)) return jsonError("Each feature must be 120 characters or fewer.");
    const result = await createListing(session, {
      brand: cleanText(data.get("brand"), 80), model: cleanText(data.get("model"), 100), trim: cleanText(data.get("trim"), 80) || undefined,
      year, mileage, price, priceOnRequest, priceUsd, seats, description,
      type: type as "SUV" | "Sedan" | "Coupe" | "Electric" | "Pickup", condition: condition as "New" | "Used" | "Certified pre-owned",
      transmission: cleanText(data.get("transmission"), 60), fuel: cleanText(data.get("fuel"), 60), drivetrain: cleanText(data.get("drivetrain"), 60),
      engine: cleanText(data.get("engine"), 120), color: cleanText(data.get("color"), 80), interiorColor: cleanText(data.get("interiorColor"), 80) || undefined,
      location: cleanText(data.get("location"), 160), sellerName: cleanText(data.get("sellerName"), 120), phone: cleanText(data.get("phone"), 40), email,
      sellerType: sellerType as "Private seller" | "Dealership", features,
      importStatus: cleanText(data.get("importStatus"), 120) || undefined, registrationStatus: cleanText(data.get("registrationStatus"), 120) || undefined,
      ownershipEvidence: cleanText(data.get("ownershipEvidence"), 160) || undefined, inspectionDocuments: cleanText(data.get("inspectionDocuments"), 160) || undefined,
    }, photos, coverId);
    await logAudit({ actorUserId: session.subject, action: "listing.submitted", entity: "listing", recordId: result.id, metadata: { photoCount: result.photoCount, priceOnRequest } });
    return NextResponse.json({ ok: true, persisted: true, retained: true, published: false, status: "Pending", moderationStatus: "Pending", lifecycleStatus: "Pending Review", ...result }, { status: 201, headers: noStore });
  } catch (error) {
    return apiError(error, "The listing and photos could not be saved. Your browser draft is still available.");
  }
}
