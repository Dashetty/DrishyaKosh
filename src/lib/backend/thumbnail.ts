import sharp from 'sharp';
import {
  ALLOWED_THUMBNAIL_MIME_TYPES,
  MAX_THUMBNAIL_BYTES,
  YOUTUBE_ID_RE,
  detectImageMimeFromBytes,
} from './validation.ts';

export const THUMBNAIL_WIDTH = 1280;
export const THUMBNAIL_HEIGHT = 720;

export interface ProcessedThumbnail {
  buffer: Buffer;
  width: number;
  height: number;
  bytes: number;
  contentType: 'image/webp';
}

/**
 * Validate raw uploaded bytes (size + magic-byte signature) and encode them to
 * a clean, metadata-stripped 1280x720 WebP ready for Supabase Storage.
 */
export async function processThumbnailBuffer(
  input: Uint8Array,
  declaredMime?: string,
): Promise<ProcessedThumbnail> {
  if (input.byteLength === 0) {
    throw new Error('Image file is empty');
  }
  if (input.byteLength > MAX_THUMBNAIL_BYTES) {
    throw new Error('Image file exceeds the 5 MB limit');
  }

  const detectedMime = detectImageMimeFromBytes(input);
  if (!detectedMime || !ALLOWED_THUMBNAIL_MIME_TYPES.has(detectedMime)) {
    throw new Error('Unsupported image format. Upload a JPEG, PNG, WebP, or AVIF file');
  }
  if (declaredMime && !ALLOWED_THUMBNAIL_MIME_TYPES.has(declaredMime.toLowerCase())) {
    throw new Error('Unsupported image MIME type');
  }

  let output: Buffer;
  try {
    output = await sharp(input, { failOn: 'error', limitInputPixels: 40_000_000 })
      .rotate()
      .resize(THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT, {
        fit: 'cover',
        position: 'centre',
        withoutEnlargement: false,
      })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();
  } catch {
    throw new Error('Could not decode image file');
  }

  if (output.byteLength > MAX_THUMBNAIL_BYTES) {
    throw new Error('Encoded WebP thumbnail exceeds the 5 MB bucket limit');
  }

  return {
    buffer: output,
    width: THUMBNAIL_WIDTH,
    height: THUMBNAIL_HEIGHT,
    bytes: output.byteLength,
    contentType: 'image/webp',
  };
}

/** Build a versioned, immutable storage object name so CDN caches never serve stale stills. */
export function buildThumbnailObjectPath(youtubeId: string, nowMs = Date.now()): string {
  if (!YOUTUBE_ID_RE.test(youtubeId)) {
    throw new Error('Invalid YouTube video ID');
  }
  return `${youtubeId}-${Math.trunc(nowMs)}.webp`;
}
