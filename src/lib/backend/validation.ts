import { z } from 'zod';

export const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const CATEGORY_NUMBER_RE = /^[0-9]{2,3}$/;
export const CATALOG_NUMBER_RE = /^DK-[0-9]{3,}$/;
export const DURATION_RE = /^([0-9]{1,2}:[0-5][0-9]:[0-5][0-9]|[0-9]{1,3}:[0-5][0-9])$/;
export const THUMB_PATH_RE = /^[A-Za-z0-9_-]{11}(?:-[0-9]+)?\.webp$/;

export const MAX_THUMBNAIL_BYTES = 4 * 1024 * 1024; // 4 MB (fits Vercel's 4.5 MB request cap)

export const ALLOWED_THUMBNAIL_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

/**
 * Extract a strictly validated 11-character YouTube video ID from a bare ID or
 * any standard YouTube URL (watch, youtu.be, shorts, embed, live).
 * Returns null for anything malformed or pointing at another host.
 */
export function parseYouTubeId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_RE.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(withProtocol);
  } catch {
    return null;
  }

  const host = parsed.hostname
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/^m\./, '');
  let candidate: string | null = null;

  if (host === 'youtu.be') {
    candidate = parsed.pathname.split('/').find(Boolean) ?? null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parsed.pathname === '/watch') {
      candidate = parsed.searchParams.get('v');
    } else {
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        (segments[0] === 'embed' ||
          segments[0] === 'shorts' ||
          segments[0] === 'live' ||
          segments[0] === 'v')
      ) {
        candidate = segments[1] ?? null;
      }
    }
  }

  if (!candidate) return null;
  return YOUTUBE_ID_RE.test(candidate) ? candidate : null;
}

/** Generate a safe lowercase kebab-case slug from human text. */
export function slugify(input: string, maxLength = 80): string {
  const normalized = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  if (normalized.length <= maxLength) return normalized;
  return normalized.slice(0, maxLength).replace(/-+$/, '');
}

/**
 * Normalize duration strings such as "02:19", "2:19", "01:05:30", or "1:05:30".
 * Rejects invalid seconds (>= 60), zero-length values, or non-numeric garbage.
 */
export function normalizeDuration(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(':');
  if (parts.length !== 2 && parts.length !== 3) return null;
  if (!parts.every((part) => /^[0-9]+$/.test(part))) return null;

  if (parts.length === 2) {
    const minutes = Number.parseInt(parts[0], 10);
    const seconds = Number.parseInt(parts[1], 10);
    if (!Number.isFinite(minutes) || !Number.isFinite(seconds)) return null;
    if (minutes > 999 || seconds > 59) return null;
    if (minutes === 0 && seconds === 0) return null;
    const formatted = `${minutes}:${String(seconds).padStart(2, '0')}`;
    return DURATION_RE.test(formatted) ? formatted : null;
  }

  const hours = Number.parseInt(parts[0], 10);
  const minutes = Number.parseInt(parts[1], 10);
  const seconds = Number.parseInt(parts[2], 10);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds)) {
    return null;
  }
  if (hours > 99 || minutes > 59 || seconds > 59) return null;
  if (hours === 0 && minutes === 0 && seconds === 0) return null;

  if (hours === 0) {
    const formatted = `${minutes}:${String(seconds).padStart(2, '0')}`;
    return DURATION_RE.test(formatted) ? formatted : null;
  }

  const formatted = `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return DURATION_RE.test(formatted) ? formatted : null;
}

/**
 * Inspect magic bytes so disguised HTML/SVG/script files are rejected before
 * reaching image decoding. Supports JPEG, PNG, WebP, and AVIF/ISO BMFF.
 */
export function detectImageMimeFromBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF .... WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  // AVIF: .... ftyp (avif | avis | mif1)
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (brand === 'avif' || brand === 'avis' || brand === 'mif1') {
      return 'image/avif';
    }
  }

  return null;
}

export const reelStatusSchema = z.enum(['draft', 'published', 'archived']);

const youtubeInputSchema = z
  .string()
  .trim()
  .min(1, 'YouTube URL or ID is required')
  .transform((value, ctx) => {
    const parsed = parseYouTubeId(value);
    if (!parsed) {
      ctx.addIssue({
        code: 'custom',
        message: 'Enter a valid YouTube URL or 11-character video ID',
      });
      return z.NEVER;
    }
    return parsed;
  });

const durationInputSchema = z
  .string()
  .trim()
  .min(1, 'Duration is required')
  .transform((value, ctx) => {
    const normalized = normalizeDuration(value);
    if (!normalized) {
      ctx.addIssue({
        code: 'custom',
        message: 'Duration must use m:ss or h:mm:ss format (for example 8:29 or 1:12:05)',
      });
      return z.NEVER;
    }
    return normalized;
  });

const optionalCatalogNumberSchema = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val.toUpperCase() : undefined))
  .refine((val) => val === undefined || CATALOG_NUMBER_RE.test(val), {
    message: 'Catalog number must look like DK-013',
  });

const optionalSlugSchema = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val.toLowerCase() : undefined))
  .refine((val) => val === undefined || (SLUG_RE.test(val) && val.length <= 120), {
    message: 'ID must contain lowercase letters, numbers, and hyphens only',
  });

export const createReelSchema = z
  .object({
    id: optionalSlugSchema,
    youtubeInput: youtubeInputSchema,
    title: z.string().trim().min(1, 'Title is required').max(200, 'Title is too long'),
    creator: z.string().trim().min(1, 'Creator is required').max(120, 'Creator is too long'),
    year: z.coerce
      .number()
      .int('Year must be a whole number')
      .min(1888, 'Year must be 1888 or later')
      .max(2100, 'Year must be 2100 or earlier'),
    genre: z.string().trim().min(1, 'Genre is required').max(60, 'Genre is too long'),
    subgenre: z.string().trim().max(60, 'Sub-genre is too long').default(''),
    category: z
      .string()
      .trim()
      .min(1, 'Category is required')
      .max(64)
      .regex(SLUG_RE, 'Category slug is invalid'),
    duration: durationInputSchema,
    curatorNote: z
      .string()
      .trim()
      .max(400, 'Curator note must be 400 characters or fewer')
      .default(''),
    note: z.string().trim().max(2000, 'Personal take must be 2000 characters or fewer').default(''),
    catalogNumber: optionalCatalogNumberSchema,
    status: reelStatusSchema.default('draft'),
    syncYoutubeThumbnail: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'published' && data.curatorNote.trim().length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['curatorNote'],
        message: 'A published Reel requires a Curator Note',
      });
    }
  });

export const updateReelSchema = z
  .object({
    id: z.string().trim().min(1).max(120).regex(SLUG_RE, 'Invalid Reel ID'),
    youtubeInput: youtubeInputSchema,
    title: z.string().trim().min(1, 'Title is required').max(200, 'Title is too long'),
    creator: z.string().trim().min(1, 'Creator is required').max(120, 'Creator is too long'),
    year: z.coerce
      .number()
      .int('Year must be a whole number')
      .min(1888, 'Year must be 1888 or later')
      .max(2100, 'Year must be 2100 or earlier'),
    genre: z.string().trim().min(1, 'Genre is required').max(60, 'Genre is too long'),
    subgenre: z.string().trim().max(60, 'Sub-genre is too long').default(''),
    category: z
      .string()
      .trim()
      .min(1, 'Category is required')
      .max(64)
      .regex(SLUG_RE, 'Category slug is invalid'),
    duration: durationInputSchema,
    curatorNote: z
      .string()
      .trim()
      .max(400, 'Curator note must be 400 characters or fewer')
      .default(''),
    note: z.string().trim().max(2000, 'Personal take must be 2000 characters or fewer').default(''),
    status: reelStatusSchema,
  })
  .superRefine((data, ctx) => {
    if (data.status === 'published' && data.curatorNote.trim().length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['curatorNote'],
        message: 'A published Reel requires a Curator Note',
      });
    }
  });

export const setReelStatusSchema = z.object({
  id: z.string().trim().min(1).max(120).regex(SLUG_RE, 'Invalid Reel ID'),
  status: reelStatusSchema,
});

export const reorderReelsSchema = z.object({
  category: z.string().trim().min(1).max(64).regex(SLUG_RE, 'Invalid Category slug'),
  reelIds: z
    .array(z.string().trim().min(1).max(120).regex(SLUG_RE, 'Invalid Reel ID'))
    .min(1, 'Provide at least one Reel ID')
    .max(500),
});

export const createCategorySchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Slug is required')
    .max(64)
    .regex(SLUG_RE, 'Slug must use lowercase letters, numbers, and hyphens'),
  number: z
    .string()
    .trim()
    .regex(CATEGORY_NUMBER_RE, 'Number must be 2 or 3 digits (for example 05)'),
  title: z.string().trim().min(1, 'Title is required').max(60, 'Title is too long'),
  creditLabel: z
    .string()
    .trim()
    .min(1, 'Credit label is required')
    .max(32, 'Credit label is too long')
    .transform((v) => v.toUpperCase()),
});

export const updateCategorySchema = z.object({
  slug: z.string().trim().min(1).max(64).regex(SLUG_RE, 'Invalid Category slug'),
  number: z
    .string()
    .trim()
    .regex(CATEGORY_NUMBER_RE, 'Number must be 2 or 3 digits (for example 05)'),
  title: z.string().trim().min(1, 'Title is required').max(60, 'Title is too long'),
  creditLabel: z
    .string()
    .trim()
    .min(1, 'Credit label is required')
    .max(32, 'Credit label is too long')
    .transform((v) => v.toUpperCase()),
});

export const reorderCategoriesSchema = z.object({
  slugs: z
    .array(z.string().trim().min(1).max(64).regex(SLUG_RE, 'Invalid Category slug'))
    .min(1)
    .max(100),
});

export const loginSchema = z.object({
  passphrase: z.string().min(1, 'Enter the Studio passphrase').max(256),
});

export function formatZodError(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) return 'Invalid input';
  return first.message;
}

export type CreateReelInput = z.infer<typeof createReelSchema>;
export type UpdateReelInput = z.infer<typeof updateReelSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
