export interface RateLimitResult {
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
}

interface Bucket {
  attempts: number;
  windowStartMs: number;
  lockedUntilMs: number | null;
}

export interface RateLimitOptions {
  maxAttempts?: number;
  windowSeconds?: number;
  lockoutSeconds?: number;
  maxEntries?: number;
}

/**
 * Bounded in-memory sliding-window rate limiter used as a fallback when
 * Supabase is not configured (local dev/tests) or temporarily unreachable.
 */
export class MemoryRateLimiter {
  private readonly store = new Map<string, Bucket>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly lockoutMs: number;
  private readonly maxEntries: number;

  constructor(options?: RateLimitOptions) {
    this.maxAttempts = options?.maxAttempts ?? 5;
    this.windowMs = (options?.windowSeconds ?? 900) * 1000;
    this.lockoutMs = (options?.lockoutSeconds ?? 900) * 1000;
    this.maxEntries = options?.maxEntries ?? 2000;
  }

  private prune(nowMs: number): void {
    if (this.store.size < this.maxEntries) return;
    for (const [key, bucket] of this.store) {
      const windowExpired = nowMs - bucket.windowStartMs >= this.windowMs;
      const lockExpired = bucket.lockedUntilMs === null || bucket.lockedUntilMs <= nowMs;
      if (windowExpired && lockExpired) {
        this.store.delete(key);
      }
    }
    // Evict oldest keys if still above cap (protects memory under IP spray).
    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
  }

  check(key: string, nowMs = Date.now()): RateLimitResult {
    this.prune(nowMs);
    const existing = this.store.get(key);

    if (existing?.lockedUntilMs && existing.lockedUntilMs > nowMs) {
      return {
        allowed: false,
        remainingAttempts: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.lockedUntilMs - nowMs) / 1000)),
      };
    }

    if (!existing || nowMs - existing.windowStartMs >= this.windowMs) {
      const attempts = 1;
      const lockedUntilMs = attempts >= this.maxAttempts ? nowMs + this.lockoutMs : null;
      this.store.set(key, { attempts, windowStartMs: nowMs, lockedUntilMs });
      return lockedUntilMs
        ? {
            allowed: false,
            remainingAttempts: 0,
            retryAfterSeconds: Math.ceil(this.lockoutMs / 1000),
          }
        : {
            allowed: true,
            remainingAttempts: Math.max(0, this.maxAttempts - attempts),
            retryAfterSeconds: 0,
          };
    }

    const attempts = existing.attempts + 1;
    const lockedUntilMs = attempts >= this.maxAttempts ? nowMs + this.lockoutMs : null;
    this.store.set(key, {
      attempts,
      windowStartMs: existing.windowStartMs,
      lockedUntilMs,
    });

    if (lockedUntilMs) {
      return {
        allowed: false,
        remainingAttempts: 0,
        retryAfterSeconds: Math.ceil(this.lockoutMs / 1000),
      };
    }

    return {
      allowed: true,
      remainingAttempts: Math.max(0, this.maxAttempts - attempts),
      retryAfterSeconds: 0,
    };
  }

  clear(key: string): void {
    this.store.delete(key);
  }
}
