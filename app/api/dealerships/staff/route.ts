import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { consumeRateLimit } from "@/lib/rateLimit";
import { addDealershipStaff, updateDealershipStaff } from "@/lib/dealerships";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "dealership:staff", 60, 900);
    if (!limit.allowed) return NextResponse.json({ error: "Too many staff updates. Please slow down." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sign in to manage dealership staff." }, { status: 401, headers: noStore });
    if (Number(request.headers.get("content-length") || 0) > 8000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const action = String(body.action || "add");
    if (action === "add") {
      const staff = await addDealershipStaff(session, body);
      return NextResponse.json({ ok: true, persisted: true, staff }, { status: 201, headers: noStore });
    }
    if (["activate", "suspend", "remove"].includes(action)) {
      const result = await updateDealershipStaff(session, String(body.staffId || ""), action);
      if (!result) return NextResponse.json({ error: "Staff member not found." }, { status: 404, headers: noStore });
      return NextResponse.json({ ok: true, persisted: true, ...result }, { headers: noStore });
    }
    return NextResponse.json({ error: "Unknown staff action." }, { status: 400, headers: noStore });
  } catch (error) {
    return apiError(error, "The dealership staff change could not be saved.");
  }
}
