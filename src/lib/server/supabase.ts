import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ServiceUnavailableError } from '@/lib/backend/errors';
import { THUMB_PATH_RE } from '@/lib/backend/validation';
import { getSupabaseEnv } from './env';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

/**
 * Return the server-only Supabase admin client (service_role).
 * Recreates automatically if environment variables change during dev reloads.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const env = getSupabaseEnv();
  if (!env) return null;

  const cacheKey = `${env.url}:${env.secretKey.slice(0, 12)}`;
  if (cachedClient && cachedKey === cacheKey) {
    return cachedClient;
  }

  cachedClient = createClient(env.url, env.secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        'X-Client-Info': 'drishyakosh-server/1.0',
      },
    },
  });
  cachedKey = cacheKey;
  return cachedClient;
}

export function requireSupabaseAdmin(): SupabaseClient {
  const client = getSupabaseAdmin();
  if (!client) {
    throw new ServiceUnavailableError(
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY to .env.local',
    );
  }
  return client;
}

export function getThumbnailBucket(): string {
  return getSupabaseEnv()?.thumbnailBucket ?? 'thumbnails';
}

/**
 * Build a safe public CDN URL for a stored WebP thumbnail.
 * Appends a version query parameter when thumbUpdatedAt is present so browsers
 * never show stale stills if a non-versioned object path is ever replaced.
 */
export function buildPublicThumbnailUrl(
  thumbPath: string | null | undefined,
  thumbUpdatedAt?: string | null,
): string | null {
  if (!thumbPath || !THUMB_PATH_RE.test(thumbPath)) return null;
  const env = getSupabaseEnv();
  if (!env) return null;

  const base = `${env.url}/storage/v1/object/public/${encodeURIComponent(env.thumbnailBucket)}/${encodeURIComponent(thumbPath)}`;
  if (!thumbUpdatedAt) return base;
  const epoch = Date.parse(thumbUpdatedAt);
  if (!Number.isFinite(epoch)) return base;
  return `${base}?v=${Math.trunc(epoch / 1000)}`;
}
