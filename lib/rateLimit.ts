import { query, table } from "@/lib/db";

export function requestIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  return forwarded.split(",")[0]?.trim() || request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function consumeRateLimit(request: Request, bucket: string, limit: number, windowSeconds: number) {
  const { hashIp } = await import("@/lib/passwords");
  const ip = hashIp(requestIp(request));
  const now = Math.floor(Date.now() / 1000);
  const windowStart = Math.floor(now / windowSeconds) * windowSeconds;
  const result = await query<{ count: number }>(
    `INSERT INTO ${table("rate_limits")} AS rl (bucket, window_start, count) VALUES ($1,$2,1)
     ON CONFLICT (bucket, window_start) DO UPDATE SET count = rl.count + 1
     RETURNING count`,
    [`${bucket}:${ip}`, windowStart],
  );
  const count = Number(result.rows[0]?.count || 1);
  try {
    await query(`DELETE FROM ${table("rate_limits")} WHERE window_start < $1`, [now - 86_400]);
  } catch { /* Cleanup is best effort. */ }
  return { allowed: count <= limit, remaining: Math.max(0, limit - count), retryAfter: Math.max(1, windowStart + windowSeconds - now), key: ip };
}

export function rateLimitResponse(message: string, retryAfter: number) {
  return { error: message, retryAfter };
}
