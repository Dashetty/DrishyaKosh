import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const MIN_SESSION_SECRET_LENGTH = 32;
export const DEFAULT_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const SESSION_VERSION = 'v1';
const SCRYPT_KEY_LENGTH = 64;
const MAX_CLOCK_SKEW_SECONDS = 60;

export interface StudioSessionPayload {
  sub: 'curator';
  iat: number;
  exp: number;
  jti: string;
}

function assertValidSecret(secret: string): void {
  if (secret.length < MIN_SESSION_SECRET_LENGTH) {
    throw new Error(
      `STUDIO_SESSION_SECRET must be at least ${MIN_SESSION_SECRET_LENGTH} characters long`,
    );
  }
}

/**
 * Create a salted scrypt hash suitable for STUDIO_PASSPHRASE_HASH.
 * Format: scrypt$<saltHex>$<derivedKeyHex>
 */
export function hashPassphrase(passphrase: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(passphrase, salt, SCRYPT_KEY_LENGTH).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/**
 * Constant-time passphrase verification.
 * Accepts either a pre-computed scrypt hash (STUDIO_PASSPHRASE_HASH) or a plain
 * passphrase (STUDIO_PASSPHRASE). Both paths compare fixed-length digests using
 * timingSafeEqual so input length never leaks through timing.
 */
export function verifyPassphrase(
  candidate: string,
  config: { passphrase?: string; passphraseHash?: string },
): boolean {
  if (!candidate) return false;

  if (config.passphraseHash) {
    const parts = config.passphraseHash.split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
    const [, saltHex, storedHex] = parts;
    if (!saltHex || !storedHex || storedHex.length !== SCRYPT_KEY_LENGTH * 2) return false;
    const stored = Buffer.from(storedHex, 'hex');
    if (stored.length !== SCRYPT_KEY_LENGTH) return false;
    const derived = scryptSync(candidate, saltHex, SCRYPT_KEY_LENGTH);
    return timingSafeEqual(derived, stored);
  }

  if (config.passphrase) {
    // Fixed per-comparison salt + scrypt equalizes both digest length and work factor.
    const ephemeralSalt = randomBytes(16);
    const a = scryptSync(candidate, ephemeralSalt, 32);
    const b = scryptSync(config.passphrase, ephemeralSalt, 32);
    return timingSafeEqual(a, b);
  }

  return false;
}

function signSegment(input: string, secret: string): string {
  return createHmac('sha256', secret).update(input).digest('base64url');
}

/** Sign a stateless Curator Studio session token (HMAC-SHA256). */
export function createSessionToken(
  secret: string,
  options?: { nowMs?: number; ttlSeconds?: number },
): { token: string; payload: StudioSessionPayload } {
  assertValidSecret(secret);
  const nowSeconds = Math.floor((options?.nowMs ?? Date.now()) / 1000);
  const ttl = options?.ttlSeconds ?? DEFAULT_SESSION_TTL_SECONDS;

  const payload: StudioSessionPayload = {
    sub: 'curator',
    iat: nowSeconds,
    exp: nowSeconds + ttl,
    jti: randomBytes(16).toString('hex'),
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signingInput = `${SESSION_VERSION}.${encoded}`;
  const signature = signSegment(signingInput, secret);

  return {
    token: `${signingInput}.${signature}`,
    payload,
  };
}

/** Verify a signed session token. Returns the payload or null on any failure. */
export function verifySessionToken(
  token: string | undefined | null,
  secret: string,
  options?: { nowMs?: number },
): StudioSessionPayload | null {
  if (!token || secret.length < MIN_SESSION_SECRET_LENGTH) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [version, encoded, signature] = parts;
  if (version !== SESSION_VERSION || !encoded || !signature) return null;

  const expectedSig = signSegment(`${version}.${encoded}`, secret);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const candidate = parsed as Partial<StudioSessionPayload>;
  if (
    candidate.sub !== 'curator' ||
    typeof candidate.iat !== 'number' ||
    typeof candidate.exp !== 'number' ||
    typeof candidate.jti !== 'string' ||
    !Number.isFinite(candidate.iat) ||
    !Number.isFinite(candidate.exp) ||
    candidate.jti.length < 16
  ) {
    return null;
  }

  const nowSeconds = Math.floor((options?.nowMs ?? Date.now()) / 1000);
  if (candidate.exp <= nowSeconds) return null;
  if (candidate.iat > nowSeconds + MAX_CLOCK_SKEW_SECONDS) return null;

  return {
    sub: 'curator',
    iat: candidate.iat,
    exp: candidate.exp,
    jti: candidate.jti,
  };
}

/** Hash an IP address with the session secret so raw client IPs are never persisted. */
export function hashRateLimitKey(rawIp: string, secret: string): string {
  const normalized = rawIp.trim().toLowerCase() || 'unknown';
  return createHmac('sha256', secret || 'local-fallback-key')
    .update(`studio-login:${normalized}`)
    .digest('hex')
    .slice(0, 48);
}
