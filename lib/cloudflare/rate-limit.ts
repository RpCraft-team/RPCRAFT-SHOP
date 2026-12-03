import type { ShopEnv } from "@/lib/cloudflare/env";
import { hashToken } from "@/lib/cloudflare/crypto";

type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfter: number;
};

async function incrementCounter(
  env: ShopEnv,
  keyHash: string,
  maxRequests: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const now = Math.floor(Date.now() / 1000);
  const resetBefore = now - windowSeconds;

  const result = await env.DB.prepare(`
    INSERT INTO rate_limits (
      key_hash, window_started_at, request_count,
      cooldown_until, cooldown_level, blocked_attempts
    )
    VALUES (?, ?, 1, 0, 0, 0)
    ON CONFLICT(key_hash) DO UPDATE SET
      window_started_at = CASE
        WHEN rate_limits.cooldown_until > 0
          AND rate_limits.cooldown_until <= ? THEN ?
        WHEN rate_limits.cooldown_until <= ?
          AND rate_limits.window_started_at <= ? THEN ?
        ELSE rate_limits.window_started_at
      END,
      request_count = CASE
        WHEN rate_limits.cooldown_until > 0
          AND rate_limits.cooldown_until <= ? THEN 1
        WHEN rate_limits.cooldown_until <= ?
          AND rate_limits.window_started_at <= ? THEN 1
        ELSE rate_limits.request_count + 1
      END,
      blocked_attempts = CASE
        WHEN rate_limits.cooldown_until > ? THEN
          CASE WHEN rate_limits.blocked_attempts + 1 >= 5
            THEN 0 ELSE rate_limits.blocked_attempts + 1 END
        ELSE 0
      END,
      cooldown_level = CASE
        WHEN rate_limits.cooldown_until > ? THEN
          CASE WHEN rate_limits.blocked_attempts + 1 >= 5
            THEN rate_limits.cooldown_level + 1
            ELSE rate_limits.cooldown_level END
        ELSE 0
      END,
      cooldown_until = CASE
        WHEN rate_limits.cooldown_until > ? THEN
          CASE WHEN rate_limits.blocked_attempts + 1 >= 5
            THEN ? + (rate_limits.cooldown_level + 2) * 60
            ELSE rate_limits.cooldown_until END
        WHEN rate_limits.cooldown_until > 0
          AND rate_limits.cooldown_until <= ? THEN 0
        WHEN rate_limits.request_count + 1 >= ? THEN ? + 60
        ELSE 0
      END
    RETURNING request_count, cooldown_until
  `).bind(
    keyHash, now,
    now, now, now, resetBefore, now,
    now, now, resetBefore,
    now,
    now,
    now, now, now, maxRequests, now,
  ).first<{ request_count: number; cooldown_until: number }>();

  if (!result) {
    return { allowed: false, remaining: 0, retryAfter: 0 };
  }

  const retryAfter = Math.max(0, result.cooldown_until - now);

  return {
    allowed: retryAfter === 0 && result.request_count < maxRequests,
    remaining: Math.max(0, maxRequests - result.request_count),
    retryAfter,
  };
}

export async function checkRateLimit(
  request: Request,
  env: ShopEnv,
  scope: string,
  maxRequests: number,
  windowSeconds: number,
  identifier?: string,
): Promise<RateLimitResult> {
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip) return { allowed: false, remaining: 0, retryAfter: 0 };

  const ipHash = await hashToken(`${scope}:ip:${ip}`);
  const ipLimit = await incrementCounter(env, ipHash, maxRequests, windowSeconds);
  if (!ipLimit.allowed) return ipLimit;

  if (!identifier?.trim()) return ipLimit;

  const normalized = identifier.trim().toLowerCase();
  const identityHash = await hashToken(`${scope}:identity:${normalized}`);
  const identityLimit = await incrementCounter(env, identityHash, maxRequests, windowSeconds);

  return {
    allowed: identityLimit.allowed,
    remaining: Math.min(ipLimit.remaining, identityLimit.remaining),
    retryAfter: Math.max(ipLimit.retryAfter, identityLimit.retryAfter),
  };
}
