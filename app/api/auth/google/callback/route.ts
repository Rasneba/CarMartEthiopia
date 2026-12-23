import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api";
import { cookies } from "next/headers";
import { cookieName, cookieOptions } from "@/lib/auth";
import {
  googleOAuthConfigured,
} from "@/lib/oauth";
import {
  getOAuthStateCookie,
  clearOAuthStateCookie,
  findOrCreateGoogleUser,
} from "@/lib/oauth-server";
import { consumeRateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (!googleOAuthConfigured()) {
      return NextResponse.json({ error: "Google sign-in is not configured on this marketplace." }, { status: 501, headers: noStore });
    }
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const error = url.searchParams.get("error");
    const next = url.searchParams.get("next") || "/account";
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").trim();

    if (error) {
      const store = await cookies();
      store.set(cookieName, "", { ...cookieOptions(0), path: "/" });
      return NextResponse.redirect(`${siteUrl}/login?error=google_${encodeURIComponent(error)}`);
    }
    if (!code || !state) {
      return NextResponse.redirect(`${siteUrl}/login?error=google_invalid_response`);
    }

    const stored = await getOAuthStateCookie();
    if (!stored || stored.state !== state) {
      return NextResponse.redirect(`${siteUrl}/login?error=google_state_mismatch`);
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId!,
        client_secret: clientSecret!,
        redirect_uri: `${siteUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
        code_verifier: stored.codeVerifier,
      }),
    });

    const tokens = await tokenResponse.json().catch(() => ({}));
    if (!tokenResponse.ok) {
      return NextResponse.redirect(`${siteUrl}/login?error=google_token_exchange_failed`);
    }
    const accessToken = tokens.access_token as string | undefined;
    if (!accessToken) {
      return NextResponse.redirect(`${siteUrl}/login?error=google_no_access_token`);
    }

    const userInfoResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const googleUser = await userInfoResponse.json().catch(() => ({}));
    if (!userInfoResponse.ok || !googleUser.email) {
      return NextResponse.redirect(`${siteUrl}/login?error=google_userinfo_failed`);
    }

    const callbackRequest = new Request(url.toString());
    const { user, session, isNew } = await findOrCreateGoogleUser(googleUser as { sub: string; email: string; email_verified: boolean; name: string }, callbackRequest);
    await clearOAuthStateCookie();

    const response = NextResponse.redirect(`${siteUrl}${next.startsWith("/") ? next : "/"}`);
    response.cookies.set(cookieName, session.token, cookieOptions(session.maxAge));
    response.cookies.set("carmart_session_demo", "", cookieOptions(0));
    return response;
  } catch (error) {
    return apiError(error, "Google sign-in could not be completed.");
  }
}
