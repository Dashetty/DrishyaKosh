import 'server-only';
import { MIN_SESSION_SECRET_LENGTH } from '@/lib/backend/session-crypto';

export interface SupabaseEnv {
  url: string;
  secretKey: string;
  thumbnailBucket: string;
}

export interface StudioAuthEnv {
  sessionSecret: string;
  passphrase?: string;
  passphraseHash?: string;
}

function clean(value: string | undefined): string {
  return value?.trim() ?? '';
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getSupabaseEnv(): SupabaseEnv | null {
  const url = (
    clean(process.env.NEXT_PUBLIC_SUPABASE_URL) || clean(process.env.SUPABASE_URL)
  ).replace(/\/+$/, '');
  // Prefer Supabase's new sb_secret_ key; accept legacy SUPABASE_SERVICE_ROLE_KEY as fallback.
  const secretKey =
    clean(process.env.SUPABASE_SECRET_KEY) || clean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const thumbnailBucket = clean(process.env.SUPABASE_THUMBNAIL_BUCKET) || 'thumbnails';

  if (!url || !secretKey || !isValidHttpUrl(url)) {
    return null;
  }

  return {
    url,
    secretKey,
    thumbnailBucket,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}

export function getStudioAuthEnv(): StudioAuthEnv | null {
  const sessionSecret = clean(process.env.STUDIO_SESSION_SECRET);
  const passphrase = clean(process.env.STUDIO_PASSPHRASE);
  const passphraseHash = clean(process.env.STUDIO_PASSPHRASE_HASH);

  if (sessionSecret.length < MIN_SESSION_SECRET_LENGTH) {
    return null;
  }
  if (!passphrase && !passphraseHash) {
    return null;
  }

  return {
    sessionSecret,
    passphrase: passphrase || undefined,
    passphraseHash: passphraseHash || undefined,
  };
}

export function getStudioConfigIssues(): string[] {
  const issues: string[] = [];
  const url = clean(process.env.NEXT_PUBLIC_SUPABASE_URL) || clean(process.env.SUPABASE_URL);
  const secretKey =
    clean(process.env.SUPABASE_SECRET_KEY) || clean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const secret = clean(process.env.STUDIO_SESSION_SECRET);
  const passphrase = clean(process.env.STUDIO_PASSPHRASE);
  const passphraseHash = clean(process.env.STUDIO_PASSPHRASE_HASH);

  if (!url || !isValidHttpUrl(url)) {
    issues.push('NEXT_PUBLIC_SUPABASE_URL is missing or not a valid URL');
  }
  if (!secretKey) {
    issues.push('SUPABASE_SECRET_KEY (sb_secret_...) is missing');
  }
  if (secret.length < MIN_SESSION_SECRET_LENGTH) {
    issues.push(`STUDIO_SESSION_SECRET must be at least ${MIN_SESSION_SECRET_LENGTH} characters`);
  }
  if (!passphrase && !passphraseHash) {
    issues.push('Set STUDIO_PASSPHRASE or STUDIO_PASSPHRASE_HASH');
  }

  return issues;
}
