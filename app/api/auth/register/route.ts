import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api";
import { registerAccount } from "@/lib/accounts";
import { cookieName, cookieOptions, demoCookieName } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "auth:register", 10, 3600);
    if (!limit.allowed) return NextResponse.json({ error: "Too many registration attempts. Please try again later." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    if (Number(request.headers.get("content-length") || 0) > 20_000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const result = await registerAccount(body, request);
    const response = NextResponse.json({ ok: true, persisted: true, user: { id: result.id, name: result.name, email: result.email, phone: result.phone, role: result.role, accountType: result.accountType } }, { status: 201, headers: noStore });
    response.cookies.set(cookieName, result.session.token, cookieOptions(result.session.maxAge));
    response.cookies.set(demoCookieName, "", cookieOptions(0));
    return response;
  } catch (error) {
    return apiError(error, "Registration could not be completed. Please try again.");
  }
}
