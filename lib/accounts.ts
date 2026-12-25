import { randomUUID } from "node:crypto";
import { query, table, transaction } from "@/lib/db";
import { RepositoryError } from "@/lib/repository";
import { createSession, hashSessionToken } from "@/lib/auth";
import { hashPassword, randomToken, verifyPassword } from "@/lib/passwords";
import { logAudit } from "@/lib/audit";
import { cleanText, initialsFor, isValidEmail, normalizeEmail, normalizeEthiopianPhone, passwordError, phoneDigits } from "@/lib/validation";
import { sendPasswordResetEmail } from "@/lib/mail";

export type AccountType = "buyer" | "individual_seller" | "dealer";

type RegisterInput = {
  fullName?: unknown; email?: unknown; phone?: unknown; password?: unknown; confirmPassword?: unknown; accountType?: unknown;
  businessName?: unknown; contactPerson?: unknown; businessPhone?: unknown; location?: unknown; description?: unknown;
};

export async function registerAccount(input: RegisterInput, request: Request) {
  const fullName = cleanText(input.fullName, 100);
  const email = normalizeEmail(input.email);
  const phone = normalizeEthiopianPhone(input.phone);
  const accountType = String(input.accountType || "buyer") as AccountType;
  if (fullName.length < 2) throw new RepositoryError("Enter your full name (2-100 characters).", 400);
  if (!isValidEmail(email)) throw new RepositoryError("Enter a valid email address.", 400);
  if (!phone) throw new RepositoryError("Enter a valid Ethiopian mobile number, for example 0911 123 456.", 400);
  if (!["buyer", "individual_seller", "dealer"].includes(accountType)) throw new RepositoryError("Select buyer, individual seller, or dealer.", 400);
  const mismatch = String(input.password ?? "") !== String(input.confirmPassword ?? "");
  if (mismatch) throw new RepositoryError("Passwords do not match.", 400);
  const weak = passwordError(input.password);
  if (weak) throw new RepositoryError(weak, 400);
  if (accountType === "dealer") {
    if (cleanText(input.businessName, 120).length < 2) throw new RepositoryError("Enter the registered dealership business name.", 400);
    if (!normalizeEthiopianPhone(input.businessPhone)) throw new RepositoryError("Enter a valid dealership business telephone number.", 400);
    if (cleanText(input.location, 160).length < 2) throw new RepositoryError("Enter the dealership physical location.", 400);
  }
  const existing = await query<{ id: string }>(`SELECT id FROM ${table("users")} WHERE lower(email)=$1 OR phone=$2 LIMIT 1`, [email, phone]);
  if (existing.rowCount) throw new RepositoryError("An account with this email or phone already exists. Sign in instead.", 409);

  const passwordHash = await hashPassword(String(input.password));
  const userId = randomUUID();
  const role = accountType === "dealer" ? "dealer" : "customer";
  try {
    await transaction(async (executor) => {
      await executor.query(
        `INSERT INTO ${table("users")} (id,email,phone,name,role,status,is_demo,password_hash,account_type,password_changed_at) VALUES ($1,$2,$3,$4,$5,'Active',false,$6,$7,now())`,
        [userId, email, phone, fullName, role, passwordHash, accountType],
      );
      if (accountType === "dealer") {
        const businessName = cleanText(input.businessName, 120);
        const businessPhone = normalizeEthiopianPhone(input.businessPhone)!;
        const location = cleanText(input.location, 160);
        const contactPerson = cleanText(input.contactPerson, 100) || fullName;
        const description = cleanText(input.description, 1000);
        const sellerId = randomUUID();
        await executor.query(
          `INSERT INTO ${table("sellers")} (id,user_id,name,kind,verified,phone,whatsapp,email,area,initials,status,verification_status,description)
           VALUES ($1,$2,$3,'Dealership',false,$4,$5,$6,$7,$8,'Pending','Pending',$9)`,
          [sellerId, userId, businessName, businessPhone, phoneDigits(businessPhone), email, location, initialsFor(businessName), description || `Contact: ${contactPerson}`],
        );
      }
    });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "23505") throw new RepositoryError("An account with this email or phone already exists. Sign in instead.", 409);
    throw error;
  }
  const session = await createSession(userId, request, false);
  await logAudit({ actorUserId: userId, action: "account.registered", entity: "user", recordId: userId, ipHash: createSessionIpHash(request), metadata: { accountType, role } });
  return { id: userId, name: fullName, email, phone, role, accountType, session };
}

/**
 * Lets a signed-in buyer (including every new Google account) start selling.
 * This grants no more than registering as a seller does: listings and
 * dealerships still need approval before anything is public.
 */
export async function upgradeAccount(userId: string, input: { accountType?: unknown; phone?: unknown }) {
  const accountType = String(input.accountType || "");
  if (!["individual_seller", "dealer"].includes(accountType)) throw new RepositoryError("Choose private seller or dealership.", 400);
  const phone = input.phone ? normalizeEthiopianPhone(input.phone) : null;
  if (input.phone && !phone) throw new RepositoryError("Enter a valid Ethiopian mobile number, for example 0911 123 456.", 400);
  const current = (await query<{ role: string; account_type: string; phone: string | null; is_demo: boolean }>(`SELECT role,account_type,phone,is_demo FROM ${table("users")} WHERE id=$1 AND status='Active'`, [userId])).rows[0];
  if (!current) throw new RepositoryError("Account not found.", 404);
  if (current.role !== "customer") throw new RepositoryError("This account can already sell.", 409);
  if (!current.phone && !phone) throw new RepositoryError("Add a mobile number so CarMart can reach you about your listing.", 400);
  try {
    await query(`UPDATE ${table("users")} SET account_type=$2,role=$3,phone=coalesce(phone,$4),updated_at=now() WHERE id=$1`, [userId, accountType, accountType === "dealer" ? "dealer" : "customer", phone]);
  } catch (error) {
    if ((error as { code?: string }).code === "23505") throw new RepositoryError("That phone number belongs to another account.", 409);
    throw error;
  }
  await logAudit({ actorUserId: userId, action: "account.upgraded", entity: "user", recordId: userId, metadata: { from: current.account_type, to: accountType } });
  return { accountType };
}

function createSessionIpHash(request: Request) {
  try { return hashSessionToken(request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown").slice(0, 32); } catch { return undefined; }
}

export async function loginAccount(identifierInput: unknown, passwordInput: unknown, request: Request, remember = false) {
  const identifier = String(identifierInput ?? "").trim();
  const password = String(passwordInput ?? "");
  if (!identifier || !password) throw new RepositoryError("Enter your email or phone number and password.", 400);
  const email = normalizeEmail(identifier);
  const phone = normalizeEthiopianPhone(identifier);
  const result = await query<{ id: string; email: string; name: string; role: string; status: string; password_hash: string | null; account_type: string; phone: string | null }>(
    `SELECT id,email,name,role,status,password_hash,account_type,phone FROM ${table("users")} WHERE lower(email)=$1 OR phone=$2 LIMIT 1`,
    [email, phone || "not-a-phone"],
  );
  const user = result.rows[0];
  const valid = await verifyPassword(password, user?.password_hash);
  if (!user || !valid) {
    await logAudit({ action: "auth.login_failed", entity: "user", ipHash: createSessionIpHash(request), metadata: { identifierType: identifier.includes("@") ? "email" : "phone" } });
    throw new RepositoryError("Invalid email/phone or password.", 401);
  }
  if (user.status !== "Active") throw new RepositoryError("This account is suspended. Contact marketplace support.", 403);
  const session = await createSession(user.id, request, remember);
  await logAudit({ actorUserId: user.id, action: "auth.login", entity: "user", recordId: user.id, ipHash: createSessionIpHash(request) });
  return { user: { id: user.id, name: user.name, email: user.email, role: user.role, accountType: user.account_type, phone: user.phone }, session };
}

export async function requestPasswordReset(identifierInput: unknown) {
  const identifier = String(identifierInput ?? "").trim();
  const email = normalizeEmail(identifier);
  const phone = normalizeEthiopianPhone(identifier);
  const result = await query<{ id: string; email: string; name: string; status: string }>(
    `SELECT id,email,name,status FROM ${table("users")} WHERE (lower(email)=$1 OR phone=$2) AND status='Active' AND password_hash IS NOT NULL LIMIT 1`,
    [email, phone || "not-a-phone"],
  );
  const user = result.rows[0];
  let developmentToken = "";
  if (user) {
    const token = randomToken(32);
    await query(
      `INSERT INTO ${table("password_reset_tokens")} (id,user_id,token_hash,expires_at) VALUES ($1,$2,$3,$4)`,
      [randomUUID(), user.id, hashSessionToken(token), new Date(Date.now() + 60 * 60 * 1000)],
    );
    await logAudit({ actorUserId: user.id, action: "auth.password_reset_requested", entity: "user", recordId: user.id });
    await sendPasswordResetEmail({ to: user.email, name: user.name, token });
    if (process.env.NODE_ENV !== "production" && process.env.ENABLE_DEMO_AUTH === "true") developmentToken = token;
  }
  return { developmentToken };
}

export async function resetPassword(tokenInput: unknown, passwordInput: unknown, confirmInput: unknown) {
  const token = String(tokenInput ?? "").trim();
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(token)) throw new RepositoryError("This password reset link is invalid or has expired.", 400);
  if (String(passwordInput ?? "") !== String(confirmInput ?? "")) throw new RepositoryError("Passwords do not match.", 400);
  const weak = passwordError(passwordInput);
  if (weak) throw new RepositoryError(weak, 400);
  const tokenHash = hashSessionToken(token);
  const tokenResult = await query<{ id: string; user_id: string }>(
    `SELECT id,user_id FROM ${table("password_reset_tokens")} WHERE token_hash=$1 AND used_at IS NULL AND expires_at > now() LIMIT 1`,
    [tokenHash],
  );
  const record = tokenResult.rows[0];
  if (!record) throw new RepositoryError("This password reset link is invalid or has expired.", 400);
  const passwordHash = await hashPassword(String(passwordInput));
  await transaction(async (executor) => {
    await executor.query(`UPDATE ${table("users")} SET password_hash=$2,password_changed_at=now(),updated_at=now() WHERE id=$1`, [record.user_id, passwordHash]);
    await executor.query(`UPDATE ${table("password_reset_tokens")} SET used_at=now() WHERE id=$1 OR user_id=$2`, [record.id, record.user_id]);
    await executor.query(`UPDATE ${table("sessions")} SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL`, [record.user_id]);
  });
  await logAudit({ actorUserId: record.user_id, action: "auth.password_reset_completed", entity: "user", recordId: record.user_id });
  return { ok: true };
}
