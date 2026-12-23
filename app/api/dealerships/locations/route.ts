import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { consumeRateLimit } from "@/lib/rateLimit";
import { deleteDealershipLocation, saveDealershipLocation } from "@/lib/dealerships";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "dealership:locations", 60, 900);
    if (!limit.allowed) return NextResponse.json({ error: "Too many branch updates. Please slow down." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sign in to manage dealership branches." }, { status: 401, headers: noStore });
    if (Number(request.headers.get("content-length") || 0) > 8000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const action = String(body.action || "save");
    if (action === "save") {
      const location = await saveDealershipLocation(session, body);
      return NextResponse.json({ ok: true, persisted: true, location }, { headers: noStore });
    }
    if (action === "delete") {
      const result = await deleteDealershipLocation(session, String(body.locationId || ""));
      if (!result) return NextResponse.json({ error: "Branch not found." }, { status: 404, headers: noStore });
      return NextResponse.json({ ...result, persisted: true }, { headers: noStore });
    }
    return NextResponse.json({ error: "Unknown branch action." }, { status: 400, headers: noStore });
  } catch (error) {
    return apiError(error, "The dealership branch could not be saved.");
  }
}
