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

export async function findOrCreateGoogleUser(googleUser: GoogleUserInfo, request: Request) {
  if (!googleUser.email) throw new Error("Google account has no email address.");
  const email = googleUser.email.toLowerCase();

  const existing = await query<{ id: string; email: string; name: string; role: string; status: string; google_id: string | null; account_type: string | null }>(
    `SELECT id,email,name,role,status,google_id,account_type FROM ${table("users")} WHERE lower(email)=$1 LIMIT 1`,
    [email],
  );
  const user = existing.rows[0];

  if (user) {
    if (user.status !== "Active") throw new Error("This account is suspended. Contact marketplace support.");
    if (!user.google_id) {
      await query(`UPDATE ${table("users")} SET google_id=$1,updated_at=now() WHERE id=$2`, [googleUser.sub, user.id]);
      await logAudit({ actorUserId: user.id, action: "auth.google_linked", entity: "user", recordId: user.id });
    }
    const session = await createSession(user.id, request, false);
    return { user: { id: user.id, name: user.name, email: user.email, role: user.role, accountType: user.account_type || "buyer", phone: null }, session, isNew: false };
  }

  const userId = require("node:crypto").randomBytes(16).toString("hex");
  await query(
    `INSERT INTO ${table("users")} (id,email,name,role,status,is_demo,google_id,account_type,password_changed_at) VALUES ($1,$2,$3,'customer','Active',false,$4,'buyer',now())`,
    [userId, email, googleUser.name, googleUser.sub],
  );
  await logAudit({ actorUserId: userId, action: "auth.google_registered", entity: "user", recordId: userId, metadata: { email, googleId: googleUser.sub } });
  const session = await createSession(userId, request, false);
  return { user: { id: userId, name: googleUser.name, email, role: "customer", accountType: "buyer", phone: null }, session, isNew: true };
}
