import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { consumeRateLimit } from "@/lib/rateLimit";
import { getAdminDealerships, reviewDealership } from "@/lib/dealerships";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const actions = ["review", "request_info", "approve", "reject", "suspend", "reactivate", "expire", "verify_branch", "unverify_branch", "document_review"];

export async function GET() {
  try {
    const session = await requireRole("admin");
    if (!session) return NextResponse.json({ error: "Administrator authorization required." }, { status: 403, headers: noStore });
    const dealerships = await getAdminDealerships(session);
    return NextResponse.json({ ok: true, dealerships }, { headers: noStore });
  } catch (error) {
    return apiError(error, "Dealership verification records could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireRole("admin");
    if (!session) return NextResponse.json({ error: "Administrator authorization required." }, { status: 403, headers: noStore });
    const limit = await consumeRateLimit(request, "admin:dealerships", 120, 900);
    if (!limit.allowed) return NextResponse.json({ error: "Too many verification actions. Please slow down." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    if (Number(request.headers.get("content-length") || 0) > 8000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const action = String(body.action || "");
    if (!actions.includes(action)) return NextResponse.json({ error: "Invalid dealership review action." }, { status: 400, headers: noStore });
    const id = String(body.id || "");
    const result = await reviewDealership(session, id, action, body);
    if (!result) return NextResponse.json({ error: "Dealership not found." }, { status: 404, headers: noStore });
    const dealerships = await getAdminDealerships(session);
    return NextResponse.json({ ok: true, persisted: true, ...result, dealerships }, { headers: noStore });
  } catch (error) {
    return apiError(error, "The dealership verification decision could not be saved.");
  }
}
