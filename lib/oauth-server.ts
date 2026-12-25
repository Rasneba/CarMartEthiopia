import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { query, table } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import type { GoogleUserInfo } from "@/lib/oauth";

const oauthCookieName = "carmart_oauth_state";

function oauthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 10 * 60,
  };
}

export async function setOAuthStateCookie(state: string, codeVerifier: string, next: string | null) {
  const store = await cookies();
  const payload = JSON.stringify({ state, codeVerifier, next, createdAt: Date.now() });
  store.set(oauthCookieName, payload, oauthCookieOptions());
}

export async function getOAuthStateCookie() {
  const store = await cookies();
  const value = store.get(oauthCookieName)?.value;
  if (!value) return null;
  try {
    return JSON.parse(value) as { state: string; codeVerifier: string; next: string | null; createdAt: number };
  } catch { return null; }
}

export async function clearOAuthStateCookie() {
  const store = await cookies();
  store.set(oauthCookieName, "", { ...oauthCookieOptions(), maxAge: 0 });
}

export class GoogleSignInError extends Error {
  constructor(public code: string) { super(code); }
}

/** Google's OpenID endpoint returns `sub`/`email_verified`; the older v2 endpoint returns `id`/`verified_email`. */
export function normalizeGoogleUser(raw: Record<string, unknown>): GoogleUserInfo {
  const email = String(raw.email || "").trim().toLowerCase();
  return {
    sub: String(raw.sub || raw.id || ""),
    email,
    email_verified: raw.email_verified === true || raw.email_verified === "true" || raw.verified_email === true,
    name: String(raw.name || "").trim().slice(0, 100) || email.split("@")[0],
  };
}

type GoogleAccountRow = { id: string; email: string; name: string; role: string; status: string; google_id: string | null; account_type: string | null; password_hash: string | null };
const accountColumns = "id,email,name,role,status,google_id,account_type,password_hash";

export async function findOrCreateGoogleUser(googleUser: GoogleUserInfo, request: Request, signedInUserId: string | null = null) {
  if (!googleUser.sub || !googleUser.email) throw new GoogleSignInError("google_userinfo_failed");
  if (!googleUser.email_verified) throw new GoogleSignInError("google_email_unverified");

  const linked = (await query<GoogleAccountRow>(`SELECT ${accountColumns} FROM ${table("users")} WHERE google_id=$1 LIMIT 1`, [googleUser.sub])).rows[0];
  const byEmail = linked ? null : (await query<GoogleAccountRow>(`SELECT ${accountColumns} FROM ${table("users")} WHERE lower(email)=$1 LIMIT 1`, [googleUser.email])).rows[0];
  const user = linked || byEmail;

  if (signedInUserId && user?.id !== signedInUserId) throw new GoogleSignInError("google_email_mismatch");
  if (user) {
    if (user.status !== "Active") throw new GoogleSignInError("google_suspended");
    if (!linked) {
      if (user.google_id && user.google_id !== googleUser.sub) throw new GoogleSignInError("google_email_mismatch");
      // Email ownership is not checked at registration, so someone else may hold the
      // password to this address. Require that password once before linking Google.
      if (user.password_hash && signedInUserId !== user.id) throw new GoogleSignInError("google_password_account");
      await query(`UPDATE ${table("users")} SET google_id=$1,updated_at=now() WHERE id=$2`, [googleUser.sub, user.id]);
      await logAudit({ actorUserId: user.id, action: "auth.google_linked", entity: "user", recordId: user.id });
    }
    const session = await createSession(user.id, request, false);
    return { user: { id: user.id, name: user.name, email: user.email, role: user.role, accountType: user.account_type || "buyer", phone: null }, session, isNew: false };
  }

  const userId = randomUUID();
  await query(
    `INSERT INTO ${table("users")} (id,email,name,role,status,is_demo,google_id,account_type,password_changed_at) VALUES ($1,$2,$3,'customer','Active',false,$4,'buyer',now())`,
    [userId, googleUser.email, googleUser.name, googleUser.sub],
  );
  await logAudit({ actorUserId: userId, action: "auth.google_registered", entity: "user", recordId: userId });
  const session = await createSession(userId, request, false);
  return { user: { id: userId, name: googleUser.name, email: googleUser.email, role: "customer", accountType: "buyer", phone: null }, session, isNew: true };
}
