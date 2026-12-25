import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { getDealershipMembership } from "@/lib/dealerships";
import { respondToInquiry, updateDealerListing } from "@/lib/repository";
import { consumeRateLimit } from "@/lib/rateLimit";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "dealer:actions", 120, 900);
    if (!limit.allowed) return NextResponse.json({ error: "Too many dealer actions. Please slow down." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Dealer authorization required." }, { status: 403, headers: noStore });
    const manages = session.role === "dealer" || session.role === "admin" || session.accountType === "individual_seller" || Boolean(await getDealershipMembership(session));
    if (!manages) return NextResponse.json({ error: "A seller or dealer account is required." }, { status: 403, headers: noStore });
    if (Number(request.headers.get("content-length") || 0) > 8000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const action = String(body.action || "");
    if (action === "respond") {
      const id = String(body.inquiryId || "");
      const message = String(body.message || "").trim();
      if (!/^[a-zA-Z0-9-]{2,70}$/.test(id)) return NextResponse.json({ error: "Invalid inquiry." }, { status: 400, headers: noStore });
      if (message.length < 2 || message.length > 1000) return NextResponse.json({ error: "Response must contain 2-1,000 characters." }, { status: 400, headers: noStore });
      const result = await respondToInquiry(session, id, message);
      if (!result) return NextResponse.json({ error: "Inquiry not found or not assigned to this dealership." }, { status: 404, headers: noStore });
      await logAudit({ actorUserId: session.subject, action: "inquiry.responded", entity: "inquiry", recordId: id });
      return NextResponse.json({ ok: true, delivered: false, persisted: true, ...result }, { headers: noStore });
    }
    const vehicleId = String(body.vehicleId || "");
    if (!/^[a-zA-Z0-9-]{2,70}$/.test(vehicleId)) return NextResponse.json({ error: "Invalid vehicle." }, { status: 400, headers: noStore });
    if (action === "resubmit") {
      const result = await updateDealerListing(session, vehicleId, "resubmit", {});
      if (!result) return NextResponse.json({ error: "Only a rejected listing assigned to your account can be resubmitted." }, { status: 404, headers: noStore });
      await logAudit({ actorUserId: session.subject, action: "listing.resubmitted", entity: "listing", recordId: vehicleId });
      return NextResponse.json({ ok: true, persisted: true, ...result }, { headers: noStore });
    }
    if (action === "availability") {
      const status = String(body.status || "");
      if (!["Active", "Pending", "Reserved", "Sold", "Unavailable", "Archived"].includes(status)) return NextResponse.json({ error: "Invalid availability status." }, { status: 400, headers: noStore });
      const result = await updateDealerListing(session, vehicleId, action, { status });
      if (!result) return NextResponse.json({ error: "Listing not found or not assigned to this dealership." }, { status: 404, headers: noStore });
      await logAudit({ actorUserId: session.subject, action: "listing.availability_updated", entity: "listing", recordId: vehicleId, metadata: { status } });
      return NextResponse.json({ ok: true, persisted: true, ...result }, { headers: noStore });
    }
    if (action === "edit") {
      const price = Number(body.price);
      const mileage = Number(body.mileage);
      if (!Number.isSafeInteger(price) || price < 1000 || !Number.isSafeInteger(mileage) || mileage < 0) return NextResponse.json({ error: "Invalid price or mileage." }, { status: 400, headers: noStore });
      const hasAssignment = Object.prototype.hasOwnProperty.call(body, "assignedStaffUserId");
      const assignedStaffUserId = typeof body.assignedStaffUserId === "string" && body.assignedStaffUserId.trim() ? body.assignedStaffUserId.trim() : null;
      if (hasAssignment && assignedStaffUserId && !/^[a-zA-Z0-9-]{2,70}$/.test(assignedStaffUserId)) return NextResponse.json({ error: "Invalid staff member." }, { status: 400, headers: noStore });
      const result = await updateDealerListing(session, vehicleId, action, { price, mileage, assignedStaffUserId, hasAssignment });
      if (!result) return NextResponse.json({ error: "Listing not found or not assigned to this dealership." }, { status: 404, headers: noStore });
      await logAudit({ actorUserId: session.subject, action: "listing.edited", entity: "listing", recordId: vehicleId, metadata: hasAssignment ? { assignedStaffUserId } : undefined });
      return NextResponse.json({ ok: true, persisted: true, ...result }, { headers: noStore });
    }
    return NextResponse.json({ error: "Unknown dealer action." }, { status: 400, headers: noStore });
  } catch (error) {
    return apiError(error, "The dealer change could not be saved.");
  }
}
