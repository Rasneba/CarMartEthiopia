import { createHash, randomBytes } from "node:crypto";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").trim();

export function googleOAuthConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);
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

export function googleAuthorizationUrl(state: string, codeChallenge: string, next?: string | null | undefined) {
  const params = new URLSearchParams({
    client_id: googleClientId!,
    redirect_uri: `${siteUrl}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    access_type: "offline",
    prompt: "consent",
  });
  if (next) params.set("next", next);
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
