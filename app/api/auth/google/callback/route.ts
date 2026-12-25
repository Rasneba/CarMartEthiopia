import { NextResponse } from "next/server";
import { cookieName, cookieOptions, getSession } from "@/lib/auth";
import { googleCredentials, googleOAuthConfigured, oauthSiteUrl } from "@/lib/oauth";
import { GoogleSignInError, clearOAuthStateCookie, findOrCreateGoogleUser, getOAuthStateCookie, normalizeGoogleUser } from "@/lib/oauth-server";
import { safeLocalPath } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const siteUrl = oauthSiteUrl(request);
  const url = new URL(request.url);
  let next = "";
  let linking = false;
  const fail = (code: string) => NextResponse.redirect(linking ? `${siteUrl}/account?error=${code}` : `${siteUrl}/login?error=${code}${next ? `&next=${encodeURIComponent(next)}` : ""}`);
  try {
    if (!googleOAuthConfigured()) return fail("google_not_configured");
    const stored = await getOAuthStateCookie();
    const session = await getSession();
    const signedInUserId = session && !session.demo ? session.subject : null;
    linking = Boolean(signedInUserId);
    next = safeLocalPath(stored?.next);

    // Cancelling on Google's screen leaves any existing session untouched.
    const error = url.searchParams.get("error");
    if (error) return fail(error === "access_denied" ? "google_access_denied" : "google_failed");
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    if (!code || !state) return fail("google_invalid_response");
    if (!stored || stored.state !== state) return fail("google_state_mismatch");

    const { clientId, clientSecret } = googleCredentials();
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code, client_id: clientId, client_secret: clientSecret, redirect_uri: `${siteUrl}/api/auth/google/callback`,
        grant_type: "authorization_code", code_verifier: stored.codeVerifier,
      }),
    });
    const tokens = await tokenResponse.json().catch(() => ({})) as { access_token?: string };
    if (!tokenResponse.ok || !tokens.access_token) return fail("google_token_exchange_failed");

    const userInfoResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    if (!userInfoResponse.ok) return fail("google_userinfo_failed");
    const googleUser = normalizeGoogleUser(await userInfoResponse.json());

    const result = await findOrCreateGoogleUser(googleUser, request, signedInUserId);
    await clearOAuthStateCookie();
    const response = NextResponse.redirect(`${siteUrl}${next || (linking ? "/account?google=connected" : result.isNew ? "/account?welcome=1" : "/account")}`);
    response.cookies.set(cookieName, result.session.token, cookieOptions(result.session.maxAge));
    response.cookies.set("carmart_session_demo", "", cookieOptions(0));
    return response;
  } catch (error) {
    if (error instanceof GoogleSignInError) return fail(error.code);
    console.error("Google sign-in could not complete:", error instanceof Error ? error.message : "unknown error");
    return fail("google_failed");
  }
}
