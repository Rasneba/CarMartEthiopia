import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { consumeRateLimit } from "@/lib/rateLimit";
import { getDealershipWorkspace, saveDealershipDraft, submitDealership } from "@/lib/dealerships";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sign in to access dealership onboarding." }, { status: 401, headers: noStore });
    const workspace = await getDealershipWorkspace(session);
    return NextResponse.json({ ok: true, workspace }, { headers: noStore });
  } catch (error) {
    return apiError(error, "The dealership workspace could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "dealership:save", 90, 900);
    if (!limit.allowed) return NextResponse.json({ error: "Too many dealership updates. Please slow down." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sign in to manage a dealership registration." }, { status: 401, headers: noStore });
    if (Number(request.headers.get("content-length") || 0) > 30_000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const action = String(body.action || "save");
    if (action === "save") {
      const dealership = await saveDealershipDraft(session, body);
      return NextResponse.json({ ok: true, persisted: true, dealership }, { headers: noStore });
    }
    if (action === "submit" || action === "resubmit") {
      const dealership = await submitDealership(session, body.consent === true, body.nameConsistencyConfirmed === true);
      return NextResponse.json({ ok: true, persisted: true, dealership }, { headers: noStore });
    }
    return NextResponse.json({ error: "Unknown dealership action." }, { status: 400, headers: noStore });
  } catch (error) {
    return apiError(error, "The dealership registration could not be saved.");
  }
}
