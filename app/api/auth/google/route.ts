import { NextResponse } from "next/server";
import { consumeRateLimit } from "@/lib/rateLimit";
import { googleOAuthConfigured, generateCodeVerifier, generateCodeChallenge, generateState, googleAuthorizationUrl, oauthSiteUrl } from "@/lib/oauth";
import { setOAuthStateCookie } from "@/lib/oauth-server";
import { safeLocalPath } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// This route is reached by a full page navigation, so every failure returns to
// the sign-in page with a readable message instead of a JSON response.
export async function GET(request: Request) {
  const siteUrl = oauthSiteUrl(request);
  const next = safeLocalPath(new URL(request.url).searchParams.get("next"));
  const fail = (code: string) => NextResponse.redirect(`${siteUrl}/login?error=${code}${next ? `&next=${encodeURIComponent(next)}` : ""}`);
  try {
    if (!googleOAuthConfigured()) return fail("google_not_configured");
    const limit = await consumeRateLimit(request, "auth:google", 30, 3600);
    if (!limit.allowed) return fail("google_rate_limited");
    const state = generateState();
    const codeVerifier = generateCodeVerifier();
    await setOAuthStateCookie(state, codeVerifier, next || null);
    return NextResponse.redirect(googleAuthorizationUrl(siteUrl, state, generateCodeChallenge(codeVerifier)));
  } catch (error) {
    console.error("Google sign-in could not start:", error instanceof Error ? error.message : "unknown error");
    return fail("google_failed");
  }
}
