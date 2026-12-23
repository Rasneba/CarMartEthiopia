import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api";
import { consumeRateLimit } from "@/lib/rateLimit";
import { googleOAuthConfigured, generateCodeVerifier, generateCodeChallenge, generateState, googleAuthorizationUrl } from "@/lib/oauth";
import { setOAuthStateCookie } from "@/lib/oauth-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (!googleOAuthConfigured()) {
      return NextResponse.json({ error: "Google sign-in is not configured on this marketplace." }, { status: 501, headers: noStore });
    }
    const limit = await consumeRateLimit(request, "auth:google", 10, 3600);
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many Google sign-in attempts. Please try again later." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    }
    const url = new URL(request.url);
    const next = url.searchParams.get("next");
    const state = generateState();
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = generateCodeChallenge(codeVerifier);
    await setOAuthStateCookie(state, codeVerifier, next);
    const authorizationUrl = googleAuthorizationUrl(state, codeChallenge, next);
    return NextResponse.redirect(authorizationUrl);
  } catch (error) {
    return apiError(error, "Google sign-in could not be started.");
  }
}
