/**
 * Domain words follow CONTEXT.md (terminology change, 2026-10-24):
 *   Reel     = one specific video (the type name for it stays `Video`)
 *   Category = a thematic group of Reels
 * Docs/platforms written before that date may use "Reel" for the group
 * sense now called `Category` (see ADR-0006).
 */

export type CategorySlug = string;

export type ReelStatus = 'draft' | 'published' | 'archived';

export interface Category {
  slug: CategorySlug;
  number: string; // "01"
  title: string; // "Design"
  /** Optional curator-configured credit label ("SPEAKER", "ARTIST", etc.) */
  creditLabel?: string;
  /** Display order across the Archive */
  sort?: number;
}

/** One Reel — a single curated video in the Archive (public DTO). */
export interface Video {
  /** stable id — survives CMS swaps, curator-assigned order */
  id: string;
  youtubeId: string;
  title: string;
  creator: string;
  year: number;
  genre: string;
  /** the Category this Reel belongs to */
  category: CategorySlug;
  /** m:ss or h:mm:ss as displayed on the frame */
  duration: string;
  /** the curator's one-line reason this was saved (the pull-quote) */
  curatorNote: string;
  /**
   * the curator's personal take, shown on the opened ticket's paper panel.
   * Empty until the curator writes it; the panel falls back to curatorNote.
   * Designed for 2 to 6 lines (about 280 characters).
   */
  note: string;
  /**
   * the finer genre under the Category (for example synth-pop or comedy).
   * Empty until the curator approves the suggestions; the panel falls back
   * to genre.
   */
  subgenre: string;
  /** DK-001 … — printed on the frame, never derived at runtime */
  catalogNumber: string;
  /** Optional Supabase Storage WebP thumbnail URL (falls back to YouTube) */
  thumbUrl?: string | null;
}

/** Full Category record used inside Curator Studio. */
export interface StudioCategory extends Category {
  creditLabel: string;
  sort: number;
  createdAt: string;
  updatedAt: string;
}

/** Full Reel record used inside Curator Studio (includes draft/archived metadata). */
export interface StudioReel extends Video {
  status: ReelStatus;
  sort: number;
  thumbPath: string | null;
  thumbUpdatedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function thumbnailUrl(youtubeId: string, quality: 'maxres' | 'hq' | 'mq' = 'maxres') {
  return `https://i.ytimg.com/vi/${youtubeId}/${quality}default.jpg`;
}

export function youtubeUrl(youtubeId: string) {
  return `https://www.youtube.com/watch?v=${youtubeId}`;
}
