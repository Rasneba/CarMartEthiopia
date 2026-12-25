import { NextResponse } from "next/server";
import { upgradeAccount } from "@/lib/accounts";
import { apiError, noStore } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sign in to change your account." }, { status: 401, headers: noStore });
    const limit = await consumeRateLimit(request, "account:upgrade", 10, 3600);
    if (!limit.allowed) return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    if (Number(request.headers.get("content-length") || 0) > 2000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const result = await upgradeAccount(session.subject, { accountType: body.accountType, phone: body.phone });
    return NextResponse.json({ ok: true, ...result }, { headers: noStore });
  } catch (error) {
    return apiError(error, "Your account could not be updated.");
  }
}
