import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api";
import { loginAccount } from "@/lib/accounts";
import { cookieName, cookieOptions, demoCookieName } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "auth:login", 20, 900);
    if (!limit.allowed) return NextResponse.json({ error: "Too many sign-in attempts. Please wait and try again." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    if (Number(request.headers.get("content-length") || 0) > 4000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const result = await loginAccount(body.identifier ?? body.email ?? body.phone, body.password, request, body.remember === true);
    const response = NextResponse.json({ ok: true, persisted: true, user: result.user }, { headers: noStore });
    response.cookies.set(cookieName, result.session.token, cookieOptions(result.session.maxAge));
    response.cookies.set(demoCookieName, "", cookieOptions(0));
    return response;
  } catch (error) {
    return apiError(error, "Sign in is temporarily unavailable. Please try again.");
  }
}
