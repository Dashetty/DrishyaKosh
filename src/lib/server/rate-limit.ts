import 'server-only';
import { hashRateLimitKey } from '@/lib/backend/session-crypto';
import { MemoryRateLimiter, type RateLimitResult } from '@/lib/backend/rate-limit-memory';
import { getStudioAuthEnv } from './env';
import { getSupabaseAdmin } from './supabase';

const MAX_LOGIN_ATTEMPTS = 5;
const WINDOW_SECONDS = 900; // 15 minutes
const LOCKOUT_SECONDS = 900; // 15 minutes

const memoryFallback = new MemoryRateLimiter({
  maxAttempts: MAX_LOGIN_ATTEMPTS,
  windowSeconds: WINDOW_SECONDS,
  lockoutSeconds: LOCKOUT_SECONDS,
});

function buildKey(rawIp: string): string {
  const secret = getStudioAuthEnv()?.sessionSecret ?? '';
  return hashRateLimitKey(rawIp, secret);
}

/**
 * Check and record a Studio authentication attempt.
 * Uses the atomic Postgres RPC when Supabase is configured (serverless-safe
 * across all instances) and degrades cleanly to the bounded in-memory limiter.
 */
export async function checkStudioLoginRateLimit(rawIp: string): Promise<RateLimitResult> {
  const key = buildKey(rawIp);
  const supabase = getSupabaseAdmin();

  if (supabase) {
    try {
      const { data, error } = await supabase.rpc('check_studio_rate_limit', {
        p_key: key,
        p_max_attempts: MAX_LOGIN_ATTEMPTS,
        p_window_seconds: WINDOW_SECONDS,
        p_lockout_seconds: LOCKOUT_SECONDS,
      });

      if (!error && Array.isArray(data) && data.length > 0) {
        const row = data[0] as {
          allowed?: boolean;
          remaining_attempts?: number;
          retry_after_seconds?: number;
        };
        return {
          allowed: Boolean(row.allowed),
          remainingAttempts: Number(row.remaining_attempts ?? 0),
          retryAfterSeconds: Number(row.retry_after_seconds ?? 0),
        };
      }
    } catch {
      // Fall back to in-memory limiter if the DB RPC is unavailable.
    }
  }

  return memoryFallback.check(key);
}

export async function clearStudioLoginRateLimit(rawIp: string): Promise<void> {
  const key = buildKey(rawIp);
  memoryFallback.clear(key);

  const supabase = getSupabaseAdmin();
  if (!supabase) return;

  try {
    await supabase.rpc('clear_studio_rate_limit', { p_key: key });
  } catch {
    // Non-fatal cleanup.
  }
}
