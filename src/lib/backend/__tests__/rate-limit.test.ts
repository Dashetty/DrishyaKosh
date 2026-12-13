import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MemoryRateLimiter } from '../rate-limit-memory.ts';

describe('MemoryRateLimiter', () => {
  it('locks out after max attempts and unlocks after lockout expires', () => {
    const limiter = new MemoryRateLimiter({
      maxAttempts: 3,
      windowSeconds: 60,
      lockoutSeconds: 120,
    });
    const t0 = 1_700_000_000_000;

    assert.deepEqual(limiter.check('ip-1', t0), {
      allowed: true,
      remainingAttempts: 2,
      retryAfterSeconds: 0,
    });
    assert.deepEqual(limiter.check('ip-1', t0 + 1000), {
      allowed: true,
      remainingAttempts: 1,
      retryAfterSeconds: 0,
    });

    const third = limiter.check('ip-1', t0 + 2000);
    assert.equal(third.allowed, false);
    assert.equal(third.remainingAttempts, 0);
    assert.equal(third.retryAfterSeconds, 120);

    const duringLock = limiter.check('ip-1', t0 + 62_000);
    assert.equal(duringLock.allowed, false);
    assert.equal(duringLock.retryAfterSeconds, 60);

    const afterLock = limiter.check('ip-1', t0 + 123_000);
    assert.equal(afterLock.allowed, true);
    assert.equal(afterLock.remainingAttempts, 2);
  });

  it('resets attempts when cleared on successful sign-in', () => {
    const limiter = new MemoryRateLimiter({
      maxAttempts: 3,
      windowSeconds: 60,
      lockoutSeconds: 60,
    });
    const t0 = 1_700_000_000_000;
    limiter.check('ip-2', t0);
    limiter.check('ip-2', t0 + 100);
    limiter.clear('ip-2');

    assert.deepEqual(limiter.check('ip-2', t0 + 200), {
      allowed: true,
      remainingAttempts: 2,
      retryAfterSeconds: 0,
    });
  });
});
