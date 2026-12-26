import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { categories as localCategories, videos as localVideos } from '@/data/videos';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  mapDatabaseError,
} from '@/lib/backend/errors';
import { buildThumbnailObjectPath, processThumbnailBuffer } from '@/lib/backend/thumbnail';
import {
  slugify,
  type CreateCategoryInput,
  type CreateReelInput,
  type UpdateCategoryInput,
  type UpdateReelInput,
} from '@/lib/backend/validation';
import { downloadYouTubeThumbnail } from '@/lib/backend/youtube';
import { CATEGORY_CREDIT_LABEL } from '@/lib/reelTokens';
import type { Category, ReelStatus, StudioCategory, StudioReel, Video } from '@/types';
import { isSupabaseConfigured } from './env';
import { requireStudioSession } from './session';
import {
  buildPublicThumbnailUrl,
  getSupabaseAdmin,
  getThumbnailBucket,
  requireSupabaseAdmin,
} from './supabase';

export const ARCHIVE_CACHE_TAG = 'archive';
const PUBLIC_CACHE_REVALIDATE_SECONDS = 3600;

interface CategoryRow {
  slug: string;
  number: string;
  title: string;
  credit_label: string;
  sort: number;
  created_at?: string;
  updated_at?: string;
}

interface ReelRow {
  id: string;
  youtube_id: string;
  title: string;
  creator: string;
  year: number;
  genre: string;
  subgenre: string;
  category: string;
  duration: string;
  curator_note: string;
  note: string;
  catalog_number: string;
  status?: ReelStatus;
  thumb_path: string | null;
  thumb_updated_at: string | null;
  sort: number;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PublicArchiveData {
  categories: Category[];
  videos: Video[];
  source: 'supabase' | 'local';
}

export interface StudioArchiveData {
  categories: StudioCategory[];
  reels: StudioReel[];
}

function mapPublicCategory(row: CategoryRow): Category {
  return {
    slug: row.slug,
    number: row.number,
    title: row.title,
    creditLabel: row.credit_label,
    sort: row.sort,
  };
}

function mapStudioCategory(row: CategoryRow): StudioCategory {
  return {
    slug: row.slug,
    number: row.number,
    title: row.title,
    creditLabel: row.credit_label,
    sort: row.sort,
    createdAt: row.created_at ?? '',
    updatedAt: row.updated_at ?? '',
  };
}

function mapPublicVideo(row: ReelRow): Video {
  const thumbUrl = buildPublicThumbnailUrl(row.thumb_path, row.thumb_updated_at);
  return {
    id: row.id,
    youtubeId: row.youtube_id,
    title: row.title,
    creator: row.creator,
    year: row.year,
    genre: row.genre,
    category: row.category,
    duration: row.duration,
    curatorNote: row.curator_note,
    note: row.note,
    subgenre: row.subgenre,
    catalogNumber: row.catalog_number,
    ...(thumbUrl ? { thumbUrl } : {}),
  };
}

function mapStudioReel(row: ReelRow): StudioReel {
  return {
    ...mapPublicVideo(row),
    status: row.status ?? 'draft',
    sort: row.sort,
    thumbPath: row.thumb_path,
    thumbUpdatedAt: row.thumb_updated_at,
    publishedAt: row.published_at ?? null,
    createdAt: row.created_at ?? '',
    updatedAt: row.updated_at ?? '',
  };
}

function getLocalArchiveFallback(): PublicArchiveData {
  const enrichedCategories: Category[] = localCategories.map((cat, idx) => ({
    slug: cat.slug,
    number: cat.number,
    title: cat.title,
    creditLabel: cat.creditLabel ?? CATEGORY_CREDIT_LABEL[cat.slug] ?? 'CREATOR',
    sort: cat.sort ?? idx + 1,
  }));

  return {
    categories: enrichedCategories,
    videos: localVideos,
    source: 'local',
  };
}

async function fetchPublicArchiveFromSupabase(): Promise<PublicArchiveData> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return getLocalArchiveFallback();
  }

  const [catRes, reelRes] = await Promise.all([
    supabase
      .from('categories')
      .select('slug, number, title, credit_label, sort')
      .order('sort', { ascending: true })
      .order('number', { ascending: true }),
    supabase
      .from('reels')
      .select(
        'id, youtube_id, title, creator, year, genre, subgenre, category, duration, curator_note, note, catalog_number, thumb_path, thumb_updated_at, sort',
      )
      .eq('status', 'published')
      .order('sort', { ascending: true })
      .order('catalog_number', { ascending: true }),
  ]);

  if (catRes.error) {
    throw mapDatabaseError(catRes.error);
  }
  if (reelRes.error) {
    throw mapDatabaseError(reelRes.error);
  }

  const categoryRows = (catRes.data ?? []) as CategoryRow[];
  const reelRows = (reelRes.data ?? []) as ReelRow[];

  const categories = categoryRows.map(mapPublicCategory);
  const categoryOrder = new Map(categories.map((cat, index) => [cat.slug, index]));

  // Preserve Category display order, then running order inside each Category.
  const videos = reelRows
    .toSorted((a, b) => {
      const catDiff =
        (categoryOrder.get(a.category) ?? 999) - (categoryOrder.get(b.category) ?? 999);
      if (catDiff !== 0) return catDiff;
      if (a.sort !== b.sort) return a.sort - b.sort;
      return a.catalog_number.localeCompare(b.catalog_number);
    })
    .map(mapPublicVideo);

  return {
    categories,
    videos,
    source: 'supabase',
  };
}

const getCachedSupabaseArchive = unstable_cache(
  fetchPublicArchiveFromSupabase,
  ['public-archive-v1'],
  {
    tags: [ARCHIVE_CACHE_TAG],
    revalidate: PUBLIC_CACHE_REVALIDATE_SECONDS,
  },
);

/**
 * Public Archive read path for `/` (Server Components).
 * - When Supabase is configured: served from Next.js cache (0 DB queries per
 *   visitor) and refreshed instantly when Curator Studio mutates data.
 * - When Supabase is not configured: serves the local seed in src/data/videos.ts
 *   so local dev and Playwright specs work with zero external setup.
 */
export const getPublicArchive = cache(async (): Promise<PublicArchiveData> => {
  if (!isSupabaseConfigured()) {
    return getLocalArchiveFallback();
  }
  return getCachedSupabaseArchive();
});

/** Uncached live read for Curator Studio (includes drafts and archived Reels). */
export async function getStudioArchive(): Promise<StudioArchiveData> {
  await requireStudioSession();
  const supabase = requireSupabaseAdmin();

  const [catRes, reelRes] = await Promise.all([
    supabase
      .from('categories')
      .select('slug, number, title, credit_label, sort, created_at, updated_at')
      .order('sort', { ascending: true })
      .order('number', { ascending: true }),
    supabase
      .from('reels')
      .select(
        'id, youtube_id, title, creator, year, genre, subgenre, category, duration, curator_note, note, catalog_number, status, thumb_path, thumb_updated_at, sort, published_at, created_at, updated_at',
      )
      .order('category', { ascending: true })
      .order('sort', { ascending: true })
      .order('catalog_number', { ascending: true }),
  ]);

  if (catRes.error) throw mapDatabaseError(catRes.error);
  if (reelRes.error) throw mapDatabaseError(reelRes.error);

  const categories = ((catRes.data ?? []) as CategoryRow[]).map(mapStudioCategory);
  const categoryOrder = new Map(categories.map((cat, index) => [cat.slug, index]));
  const reels = ((reelRes.data ?? []) as ReelRow[])
    .toSorted((a, b) => {
      const catDiff =
        (categoryOrder.get(a.category) ?? 999) - (categoryOrder.get(b.category) ?? 999);
      if (catDiff !== 0) return catDiff;
      if (a.sort !== b.sort) return a.sort - b.sort;
      return a.catalog_number.localeCompare(b.catalog_number);
    })
    .map(mapStudioReel);

  return { categories, reels };
}

async function uploadWebpToStorage(
  youtubeId: string,
  buffer: Buffer,
): Promise<{ path: string; updatedAt: string }> {
  const supabase = requireSupabaseAdmin();
  const bucket = getThumbnailBucket();
  const nowMs = Date.now();
  const objectPath = buildThumbnailObjectPath(youtubeId, nowMs);

  const { error } = await supabase.storage.from(bucket).upload(objectPath, buffer, {
    contentType: 'image/webp',
    cacheControl: '31536000',
    upsert: false,
  });

  if (error) {
    throw new Error(`Thumbnail upload failed: ${error.message}`);
  }

  return {
    path: objectPath,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

async function removeStorageObjectQuietly(objectPath: string | null | undefined): Promise<void> {
  if (!objectPath) return;
  const supabase = getSupabaseAdmin();
  if (!supabase) return;
  try {
    await supabase.storage.from(getThumbnailBucket()).remove([objectPath]);
  } catch {
    // Non-fatal cleanup.
  }
}

async function generateUniqueReelId(baseTitle: string, youtubeId: string): Promise<string> {
  const supabase = requireSupabaseAdmin();
  const base = slugify(baseTitle, 80) || `reel-${youtubeId.toLowerCase()}`;

  const { data } = await supabase
    .from('reels')
    .select('id')
    .in('id', [base, `${base}-${youtubeId.toLowerCase().slice(0, 6)}`]);

  const taken = new Set(((data ?? []) as Array<{ id: string }>).map((row) => row.id));
  if (!taken.has(base)) return base;

  const fallback = `${base.slice(0, 100)}-${youtubeId.toLowerCase().slice(0, 6)}`;
  if (!taken.has(fallback)) return fallback;

  return `${base.slice(0, 96)}-${Date.now().toString(36)}`;
}

export async function createReel(input: CreateReelInput): Promise<StudioReel> {
  await requireStudioSession();
  const supabase = requireSupabaseAdmin();

  const [id, rawStill] = await Promise.all([
    input.id
      ? Promise.resolve(input.id)
      : generateUniqueReelId(input.title, input.youtubeInput),
    input.syncYoutubeThumbnail
      ? downloadYouTubeThumbnail(input.youtubeInput).catch(() => null)
      : Promise.resolve(null),
  ]);

  let uploadedThumb: { path: string; updatedAt: string } | null = null;
  if (rawStill) {
    try {
      const processed = await processThumbnailBuffer(rawStill);
      uploadedThumb = await uploadWebpToStorage(input.youtubeInput, processed.buffer);
    } catch {
      // Do not block Reel creation if YouTube thumbnail processing/upload fails temporarily;
      // the frontend gracefully falls back to i.ytimg.com and Curator can sync later.
      uploadedThumb = null;
    }
  }

  const insertPayload: Record<string, unknown> = {
    id,
    youtube_id: input.youtubeInput,
    title: input.title,
    creator: input.creator,
    year: input.year,
    genre: input.genre,
    subgenre: input.subgenre,
    category: input.category,
    duration: input.duration,
    curator_note: input.curatorNote,
    note: input.note,
    status: input.status,
    thumb_path: uploadedThumb?.path ?? null,
    thumb_updated_at: uploadedThumb?.updatedAt ?? null,
  };

  if (input.catalogNumber) {
    insertPayload.catalog_number = input.catalogNumber;
  }

  const { data, error } = await supabase
    .from('reels')
    .insert(insertPayload)
    .select(
      'id, youtube_id, title, creator, year, genre, subgenre, category, duration, curator_note, note, catalog_number, status, thumb_path, thumb_updated_at, sort, published_at, created_at, updated_at',
    )
    .single();

  if (error) {
    if (uploadedThumb) {
      await removeStorageObjectQuietly(uploadedThumb.path);
    }
    throw mapDatabaseError(error);
  }

  return mapStudioReel(data as ReelRow);
}

export async function updateReel(input: UpdateReelInput): Promise<StudioReel> {
  await requireStudioSession();
  const supabase = requireSupabaseAdmin();

  const { data, error } = await supabase
    .from('reels')
    .update({
      youtube_id: input.youtubeInput,
      title: input.title,
      creator: input.creator,
      year: input.year,
      genre: input.genre,
      subgenre: input.subgenre,
      category: input.category,
      duration: input.duration,
      curator_note: input.curatorNote,
      note: input.note,
      status: input.status,
    })
    .eq('id', input.id)
    .select(
      'id, youtube_id, title, creator, year, genre, subgenre, category, duration, curator_note, note, catalog_number, status, thumb_path, thumb_updated_at, sort, published_at, created_at, updated_at',
    )
    .single();

  if (error) {
    throw mapDatabaseError(error);
  }

  return mapStudioReel(data as ReelRow);
}

export async function setReelStatus(id: string, status: ReelStatus): Promise<StudioReel> {
  await requireStudioSession();
  const supabase = requireSupabaseAdmin();

  const { data, error } = await supabase
    .from('reels')
    .update({ status })
    .eq('id', id)
    .select(
      'id, youtube_id, title, creator, year, genre, subgenre, category, duration, curator_note, note, catalog_number, status, thumb_path, thumb_updated_at, sort, published_at, created_at, updated_at',
    )
    .single();

  if (error) {
    throw mapDatabaseError(error);
  }

  return mapStudioReel(data as ReelRow);
}

export async function deleteReelPermanently(id: string): Promise<void> {
  await requireStudioSession();
  const supabase = requireSupabaseAdmin();

  const { data: existing, error: fetchError } = await supabase
    .from('reels')
    .select('id, status, thumb_path')
    .eq('id', id)
    .single();

  if (fetchError) {
    throw mapDatabaseError(fetchError);
  }

  const row = existing as { id: string; status: ReelStatus; thumb_path: string | null };
  if (row.status === 'published') {
    throw new ConflictError('Archive or move a live Reel to Draft before permanently deleting it');
  }

  const { error: deleteError } = await supabase.from('reels').delete().eq('id', id);
  if (deleteError) {
    throw mapDatabaseError(deleteError);
  }

  await removeStorageObjectQuietly(row.thumb_path);
}

export async function reorderCategoryReels(category: string, reelIds: string[]): Promise<void> {
  await requireStudioSession();
  const supabase = requireSupabaseAdmin();

  const { error } = await supabase.rpc('reorder_reels', {
    p_category: category,
    p_reel_ids: reelIds,
  });

  if (error) {
    throw mapDatabaseError(error);
  }
}

export async function replaceReelThumbnail(
  reelId: string,
  options: { rawBuffer?: Uint8Array; declaredMime?: string; fromYouTube?: boolean },
): Promise<StudioReel> {
  await requireStudioSession();
  const supabase = requireSupabaseAdmin();

  const { data: existing, error: fetchError } = await supabase
    .from('reels')
    .select('id, youtube_id, thumb_path')
    .eq('id', reelId)
    .single();

  if (fetchError || !existing) {
    throw fetchError ? mapDatabaseError(fetchError) : new NotFoundError('Reel was not found');
  }

  const current = existing as { id: string; youtube_id: string; thumb_path: string | null };
  const sourceBytes = options.fromYouTube
    ? await downloadYouTubeThumbnail(current.youtube_id)
    : options.rawBuffer;

  if (!sourceBytes) {
    throw new ValidationError('Provide an image file or choose YouTube sync');
  }

  let processed;
  try {
    processed = await processThumbnailBuffer(sourceBytes, options.declaredMime);
  } catch (err) {
    throw new ValidationError(err instanceof Error ? err.message : 'Invalid image file');
  }

  const uploaded = await uploadWebpToStorage(current.youtube_id, processed.buffer);

  const { data: updated, error: updateError } = await supabase
    .from('reels')
    .update({
      thumb_path: uploaded.path,
      thumb_updated_at: uploaded.updatedAt,
    })
    .eq('id', reelId)
    .select(
      'id, youtube_id, title, creator, year, genre, subgenre, category, duration, curator_note, note, catalog_number, status, thumb_path, thumb_updated_at, sort, published_at, created_at, updated_at',
    )
    .single();

  if (updateError) {
    await removeStorageObjectQuietly(uploaded.path);
    throw mapDatabaseError(updateError);
  }

  if (current.thumb_path && current.thumb_path !== uploaded.path) {
    await removeStorageObjectQuietly(current.thumb_path);
  }

  return mapStudioReel(updated as ReelRow);
}

export async function createCategory(input: CreateCategoryInput): Promise<StudioCategory> {
  await requireStudioSession();
  const supabase = requireSupabaseAdmin();

  const { data: existing } = await supabase
    .from('categories')
    .select('sort')
    .order('sort', { ascending: false })
    .limit(1);

  const nextSort = (((existing ?? [])[0] as { sort?: number } | undefined)?.sort ?? 0) + 1;

  const { data, error } = await supabase
    .from('categories')
    .insert({
      slug: input.slug,
      number: input.number,
      title: input.title,
      credit_label: input.creditLabel,
      sort: nextSort,
    })
    .select('slug, number, title, credit_label, sort, created_at, updated_at')
    .single();

  if (error) {
    throw mapDatabaseError(error);
  }

  return mapStudioCategory(data as CategoryRow);
}

export async function updateCategory(input: UpdateCategoryInput): Promise<StudioCategory> {
  await requireStudioSession();
  const supabase = requireSupabaseAdmin();

  const { data, error } = await supabase
    .from('categories')
    .update({
      number: input.number,
      title: input.title,
      credit_label: input.creditLabel,
    })
    .eq('slug', input.slug)
    .select('slug, number, title, credit_label, sort, created_at, updated_at')
    .single();

  if (error) {
    throw mapDatabaseError(error);
  }

  return mapStudioCategory(data as CategoryRow);
}

export async function deleteCategory(slug: string): Promise<void> {
  await requireStudioSession();
  const supabase = requireSupabaseAdmin();

  const { error } = await supabase.from('categories').delete().eq('slug', slug);
  if (error) {
    throw mapDatabaseError(error);
  }
}

export async function reorderCategories(slugs: string[]): Promise<void> {
  await requireStudioSession();
  const supabase = requireSupabaseAdmin();

  const { error } = await supabase.rpc('reorder_categories', {
    p_slugs: slugs,
  });

  if (error) {
    throw mapDatabaseError(error);
  }
}

/** Lightweight database connectivity check for /api/health. */
export async function checkDatabaseHealth(): Promise<{
  mode: 'supabase' | 'local';
  db: 'ok' | 'unconfigured' | 'error';
}> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { mode: 'local', db: 'unconfigured' };
  }

  const { error } = await supabase.from('categories').select('slug').limit(1);
  if (error) {
    return { mode: 'supabase', db: 'error' };
  }
  return { mode: 'supabase', db: 'ok' };
}
