import { createHash, randomBytes } from "node:crypto";

const googleClientId = () => (process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "").trim();

/** Server only. Client components receive the result as a prop because these variables never reach the browser. */
export function googleOAuthConfigured() {
  return Boolean(googleClientId() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export function googleCredentials() {
  return { clientId: googleClientId(), clientSecret: (process.env.GOOGLE_CLIENT_SECRET || "").trim() };
}

/** The configured public URL wins because it must match the redirect URI registered with Google. */
export function oauthSiteUrl(request: Request) {
  return (process.env.NEXT_PUBLIC_SITE_URL?.trim() || new URL(request.url).origin).replace(/\/+$/, "");
}

export const googleErrorMessages: Record<string, string> = {
  google_access_denied: "Google sign-in was cancelled. You can try again or use your email and password.",
  google_not_configured: "Google sign-in is not available right now. Use your email or phone and password.",
  google_rate_limited: "Too many Google sign-in attempts. Wait a few minutes and try again.",
  google_state_mismatch: "That Google sign-in link expired. Please try again.",
  google_email_unverified: "Google has not verified the email on that account. Verify it with Google, or sign in with a password.",
  google_password_account: "An account with this email already uses a password. Sign in with the password first, then connect Google from your account page.",
  google_email_mismatch: "That Google account uses a different email from the account you are signed in to.",
  google_suspended: "This account is suspended. Contact CarMart Ethiopia for help.",
};

export function googleErrorMessage(code: string | null | undefined) {
  if (!code?.startsWith("google_")) return "";
  return googleErrorMessages[code] || "Google sign-in could not be completed. Please try again or use your email and password.";
}

export function generateCodeVerifier() {
  return randomBytes(32).toString("base64url");
}

export function generateCodeChallenge(verifier: string) {
  const digest = createHash("sha256").update(verifier).digest();
  return digest.toString("base64url");
}

export function generateState() {
  return randomBytes(16).toString("hex");
}

export function googleAuthorizationUrl(siteUrl: string, state: string, codeChallenge: string) {
  const params = new URLSearchParams({
    client_id: googleClientId(),
    redirect_uri: `${siteUrl}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export type GoogleUserInfo = {
  sub: string;
  email: string;
  email_verified: boolean;
  name: string;
  picture?: string;
  given_name?: string;
  family_name?: string;
  locale?: string;
};
