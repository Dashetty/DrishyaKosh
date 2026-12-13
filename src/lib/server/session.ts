import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { UnauthorizedError } from '@/lib/backend/errors';
import {
  DEFAULT_SESSION_TTL_SECONDS,
  createSessionToken,
  verifySessionToken,
  type StudioSessionPayload,
} from '@/lib/backend/session-crypto';
import { getStudioAuthEnv } from './env';

export const STUDIO_COOKIE_NAME = 'dk_studio_session';

/** Read and verify the Curator Studio session cookie (deduped per request). */
export const getStudioSession = cache(async (): Promise<StudioSessionPayload | null> => {
  const authEnv = getStudioAuthEnv();
  if (!authEnv) return null;

  const cookieStore = await cookies();
  const raw = cookieStore.get(STUDIO_COOKIE_NAME)?.value;
  return verifySessionToken(raw, authEnv.sessionSecret);
});

/** Enforce Curator authentication inside Server Actions, DAL writes, and Route Handlers. */
export async function requireStudioSession(): Promise<StudioSessionPayload> {
  const session = await getStudioSession();
  if (!session) {
    throw new UnauthorizedError();
  }
  return session;
}

async function isHttpsRequest(): Promise<boolean> {
  const hdrs = await headers();
  const forwardedProto = hdrs.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0]?.trim().toLowerCase() === 'https';
  }
  const host = hdrs.get('host')?.toLowerCase() ?? '';
  if (host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.startsWith('[::1]')) {
    return false;
  }
  return process.env.NODE_ENV === 'production';
}

export async function setStudioSessionCookie(): Promise<void> {
  const authEnv = getStudioAuthEnv();
  if (!authEnv) {
    throw new Error('Studio authentication is not configured');
  }

  const { token } = createSessionToken(authEnv.sessionSecret, {
    ttlSeconds: DEFAULT_SESSION_TTL_SECONDS,
  });
  const cookieStore = await cookies();
  const secure = await isHttpsRequest();

  cookieStore.set(STUDIO_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: DEFAULT_SESSION_TTL_SECONDS,
  });
}

export async function clearStudioSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(STUDIO_COOKIE_NAME);
}

/** Extract the best available client IP from reverse proxy headers for rate limiting. */
export async function getClientIp(): Promise<string> {
  const hdrs = await headers();
  const realIp = hdrs.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwardedFor = hdrs.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'local';
}

/**
 * Defense-in-depth CSRF check for mutating Route Handlers: verify that the
 * Origin header (when present) matches the request Host header.
 */
export function verifySameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;

  const host =
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host')?.trim();
  if (!host) return false;

  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}
