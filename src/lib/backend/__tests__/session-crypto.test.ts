import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createSessionToken,
  hashPassphrase,
  hashRateLimitKey,
  verifyPassphrase,
  verifySessionToken,
} from '../session-crypto.ts';

const SECRET = 'a'.repeat(48);

describe('passphrase verification', () => {
  it('verifies plain passphrases and rejects wrong inputs', () => {
    assert.equal(
      verifyPassphrase('correct-horse-battery', { passphrase: 'correct-horse-battery' }),
      true,
    );
    assert.equal(verifyPassphrase('wrong', { passphrase: 'correct-horse-battery' }), false);
    assert.equal(verifyPassphrase('', { passphrase: 'correct-horse-battery' }), false);
  });

  it('verifies salted scrypt hashes and rejects tampered or malformed hashes', () => {
    const hash = hashPassphrase('my-secret-curator-key');
    assert.equal(verifyPassphrase('my-secret-curator-key', { passphraseHash: hash }), true);
    assert.equal(verifyPassphrase('wrong-key', { passphraseHash: hash }), false);
    assert.equal(
      verifyPassphrase('my-secret-curator-key', { passphraseHash: 'not-a-valid-hash' }),
      false,
    );
  });
});

describe('session tokens', () => {
  it('signs and verifies valid tokens', () => {
    const now = 1_700_000_000_000;
    const { token, payload } = createSessionToken(SECRET, { nowMs: now, ttlSeconds: 3600 });
    const verified = verifySessionToken(token, SECRET, { nowMs: now + 10_000 });
    assert.deepEqual(verified, payload);
  });

  it('rejects expired, tampered, wrong-secret, and short-secret tokens', () => {
    const now = 1_700_000_000_000;
    const { token } = createSessionToken(SECRET, { nowMs: now, ttlSeconds: 60 });

    assert.equal(verifySessionToken(token, SECRET, { nowMs: now + 61_000 }), null);
    assert.equal(verifySessionToken(`${token}x`, SECRET, { nowMs: now }), null);
    assert.equal(verifySessionToken(token, 'b'.repeat(48), { nowMs: now }), null);
    assert.equal(verifySessionToken(token, 'short-secret', { nowMs: now }), null);
    assert.throws(() => createSessionToken('too-short'));
  });

  it('hashes IP addresses deterministically without exposing raw IPs', () => {
    const h1 = hashRateLimitKey('203.0.113.42', SECRET);
    const h2 = hashRateLimitKey('203.0.113.42', SECRET);
    const h3 = hashRateLimitKey('198.51.100.9', SECRET);
    assert.equal(h1, h2);
    assert.notEqual(h1, h3);
    assert.equal(h1.includes('203.0.113.42'), false);
  });
});
