import { randomUUID } from "node:crypto";
import { SignJWT, jwtVerify, errors as joseErrors } from "jose";
import { cookies } from "next/headers";
import { cache } from "react";
import { query, table, transaction } from "@/lib/db";
import type { Actor, MarketplaceRole } from "@/lib/actor";
import { hashIp, randomToken, sha256 } from "@/lib/passwords";
import { requestIp } from "@/lib/rateLimit";

export type DemoRole = MarketplaceRole;
export type SessionUser = Actor & { name: string; email: string; accountType: string; phone: string | null };
export type DemoSession = SessionUser;

const cookieName = "carmart_session";
const demoCookieName = "carmart_session_demo";
const roles: DemoRole[] = ["customer", "dealer", "admin"];
const secret = new TextEncoder().encode(process.env.AUTH_SECRET || "local-demo-secret-change-in-production");

export function demoAuthEnabled() {
  return process.env.NODE_ENV !== "production" && process.env.ENABLE_DEMO_AUTH === "true";
}

export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export function hashSessionToken(token: string) {
  return sha256(token);
}

export async function createSession(userId: string, request?: Request, remember = false) {
  const token = randomToken(32);
  const maxAge = remember ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60;
  const expiresAt = new Date(Date.now() + maxAge * 1000);
  await query(
    `INSERT INTO ${table("sessions")} (id,user_id,token_hash,expires_at,ip_hash,user_agent) VALUES ($1,$2,$3,$4,$5,$6)`,
    [randomUUID(), userId, hashSessionToken(token), expiresAt, request ? hashIp(requestIp(request)) : null, request?.headers.get("user-agent")?.slice(0, 300) || null],
  );
  return { token, maxAge, expiresAt };
}

export async function revokeSessionToken(token: string) {
  if (!token) return;
  await query(`UPDATE ${table("sessions")} SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL`, [hashSessionToken(token)]);
}

async function ensureDemoUser(role: DemoRole) {
  const id = `demo-${role}`;
  const name = `Demo ${role[0].toUpperCase()}${role.slice(1)}`;
  await transaction(async (executor) => {
    await executor.query(
      `INSERT INTO ${table("users")} (id,email,name,role,status,is_demo,account_type) VALUES ($1,$2,$3,$4,'Active',true,$5) ON CONFLICT (id) DO NOTHING`,
      [id, `${role}@example.com`, name, role, role === "dealer" ? "dealer" : "buyer"],
    );
    if (role === "dealer") {
      await executor.query(
        `INSERT INTO ${table("sellers")} (id,user_id,name,kind,verified,phone,whatsapp,email,area,initials,status,verification_status)
         VALUES ('seller-bole',$1,'Bole Motors','Dealership',true,'+251911000000','251911000000','dealer@example.com','Bole · Addis Ababa','BM','Approved','Verified') ON CONFLICT (id) DO NOTHING`,
        [id],
      );
    }
  });
  const result = await query<{ role: DemoRole; status: string }>(`SELECT role,status FROM ${table("users")} WHERE id=$1`, [id]);
  const user = result.rows[0];
  if (!user || user.status !== "Active" || user.role !== role) throw new Error("This demo identity is not active.");
}

export async function createDemoSession(role: DemoRole) {
  if (!demoAuthEnabled()) throw new Error("Demo authentication is disabled in production.");
  await ensureDemoUser(role);
  return new SignJWT({ role, demo: true })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(`demo-${role}`)
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(secret);
}

async function demoSessionFromCookie(): Promise<SessionUser | null> {
  if (!demoAuthEnabled()) return null;
  const store = await cookies();
  const token = store.get(demoCookieName)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    const role = payload.role as DemoRole;
    if (payload.demo !== true || !roles.includes(role) || !payload.sub) return null;
    const result = await query<{ role: DemoRole; status: string; name: string; email: string }>(
      `SELECT role,status,name,email FROM ${table("users")} WHERE id=$1`,
      [payload.sub],
    );
    const user = result.rows[0];
    if (!user || user.status !== "Active" || user.role !== role) return null;
    return { role: user.role, subject: payload.sub, name: user.name, email: user.email, demo: true, accountType: role === "dealer" ? "dealer" : "buyer", phone: null };
  } catch (error) {
    if (error instanceof joseErrors.JOSEError) return null;
    throw error;
  }
}

export const getSession = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(cookieName)?.value;
  if (token) {
    const result = await query<{
      id: string; role: MarketplaceRole; status: string; name: string; email: string; account_type: string; phone: string | null; session_id: string;
    }>(
      `SELECT u.id,u.role,u.status,u.name,u.email,u.account_type,u.phone,s.id AS session_id
       FROM ${table("sessions")} s JOIN ${table("users")} u ON u.id=s.user_id
       WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
      [hashSessionToken(token)],
    );
    const user = result.rows[0];
    if (user && user.status === "Active") {
      return { subject: user.id, role: user.role, demo: false, accountType: user.account_type, name: user.name, email: user.email, phone: user.phone };
    }
    if (user && user.status !== "Active") return null;
  }
  return demoSessionFromCookie();
});

export const getDemoSession = getSession;

export async function requireRole(...allowed: DemoRole[]) {
  const session = await getSession();
  if (!session || !allowed.includes(session.role)) return null;
  return session;
}

export const requireDemoRole = requireRole;

export { cookieName, demoCookieName };
