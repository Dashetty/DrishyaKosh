import { YOUTUBE_ID_RE } from './validation.ts';

export interface YouTubeMetadata {
  youtubeId: string;
  title: string;
  creator: string;
  thumbnailUrl: string;
}

const OEMBED_TIMEOUT_MS = 8_000;
const THUMB_TIMEOUT_MS = 8_000;

/**
 * Fetch public YouTube video metadata using YouTube's official oEmbed endpoint.
 * Strictly validates the 11-character ID before issuing any outbound request so
 * user input can never alter the destination host.
 */
export async function fetchYouTubeMetadata(youtubeId: string): Promise<YouTubeMetadata> {
  if (!YOUTUBE_ID_RE.test(youtubeId)) {
    throw new Error('Invalid YouTube video ID');
  }

  const target = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    `https://www.youtube.com/watch?v=${youtubeId}`,
  )}&format=json`;

  const response = await fetch(target, {
    headers: {
      'User-Agent': 'DrishyaKosh-Studio/1.0',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(OEMBED_TIMEOUT_MS),
    cache: 'no-store',
  });

  if (response.status === 404 || response.status === 401 || response.status === 403) {
    throw new Error('YouTube video was not found or is private');
  }
  if (!response.ok) {
    throw new Error(`YouTube metadata lookup failed (HTTP ${response.status})`);
  }

  const payload = (await response.json()) as {
    title?: unknown;
    author_name?: unknown;
    thumbnail_url?: unknown;
  };

  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const creator = typeof payload.author_name === 'string' ? payload.author_name.trim() : '';
  if (!title) {
    throw new Error('YouTube returned an empty title for this video');
  }

  const bestThumb = `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
  return {
    youtubeId,
    title,
    creator: creator || 'Unknown Creator',
    thumbnailUrl:
      typeof payload.thumbnail_url === 'string' &&
      payload.thumbnail_url.startsWith('https://i.ytimg.com/')
        ? payload.thumbnail_url
        : bestThumb,
  };
}

/**
 * Download the highest-resolution YouTube thumbnail available for a validated
 * video ID (tries maxresdefault, then sddefault, then hqdefault).
 */
export async function downloadYouTubeThumbnail(youtubeId: string): Promise<Uint8Array> {
  if (!YOUTUBE_ID_RE.test(youtubeId)) {
    throw new Error('Invalid YouTube video ID');
  }

  const candidates = ['maxresdefault.jpg', 'sddefault.jpg', 'hqdefault.jpg'] as const;

  // Probe all three resolutions in parallel and pick the highest-quality valid still.
  const results = await Promise.all(
    candidates.map(async (file): Promise<Uint8Array | null> => {
      const url = `https://i.ytimg.com/vi/${youtubeId}/${file}`;
      try {
        const response = await fetch(url, {
          headers: { 'User-Agent': 'DrishyaKosh-Studio/1.0' },
          signal: AbortSignal.timeout(THUMB_TIMEOUT_MS),
          cache: 'no-store',
        });
        if (!response.ok) return null;
        const buf = new Uint8Array(await response.arrayBuffer());
        // YouTube sometimes returns a tiny 120x90 grey placeholder (< 2 KB) for missing stills.
        return buf.byteLength > 2048 ? buf : null;
      } catch {
        return null;
      }
    }),
  );

  const best = results.find((buf) => buf !== null);
  if (best) return best;

  throw new Error('Could not download a YouTube thumbnail for this video');
}
