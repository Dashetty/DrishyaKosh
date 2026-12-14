import type { Category, CategorySlug } from '@/types';

export interface CategorySpineTokens {
  chip: string;
  chipText: string;
  accent: string;
  cssVar: string;
}

/**
 * System 1 — Harmonized Editorial Print Inks (8 slots).
 * Every ink sits inside sRGB gamut, >= 19deg apart in OKLCH hue, passes WCAG AA
 * (>= 6.0:1) as text on the deep oxblood --color-ink ground, and passes WCAG AA
 * (>= 4.57:1) with --color-ink text multiplied over cream ticket paper.
 * Future Categories (05+) pull sequentially from this palette via getCategorySpine.
 */
export const EDITORIAL_INK_PALETTE: readonly CategorySpineTokens[] = [
  { chip: 'bg-cat-01', chipText: 'text-ink', accent: 'text-cat-01', cssVar: 'var(--color-cat-01)' }, // Vermilion Clay
  { chip: 'bg-cat-02', chipText: 'text-ink', accent: 'text-cat-02', cssVar: 'var(--color-cat-02)' }, // Antique Gold
  { chip: 'bg-cat-03', chipText: 'text-ink', accent: 'text-cat-03', cssVar: 'var(--color-cat-03)' }, // Dusty Sage
  { chip: 'bg-cat-04', chipText: 'text-ink', accent: 'text-cat-04', cssVar: 'var(--color-cat-04)' }, // Warm Terracotta
  { chip: 'bg-cat-05', chipText: 'text-ink', accent: 'text-cat-05', cssVar: 'var(--color-cat-05)' }, // Archival Plum
  { chip: 'bg-cat-06', chipText: 'text-ink', accent: 'text-cat-06', cssVar: 'var(--color-cat-06)' }, // Ochre Moss
  { chip: 'bg-cat-07', chipText: 'text-ink', accent: 'text-cat-07', cssVar: 'var(--color-cat-07)' }, // Pressed Rose
  { chip: 'bg-cat-08', chipText: 'text-ink', accent: 'text-cat-08', cssVar: 'var(--color-cat-08)' }, // Steel Slate
];

/**
 * Category color chips (MUMO ticket treatment): one harmonized print ink per
 * Category, mixed multiply over the cream paper.
 */
export const CATEGORY_SPINE: Record<string, CategorySpineTokens> = {
  'category-01': EDITORIAL_INK_PALETTE[0],
  'category-02': EDITORIAL_INK_PALETTE[1],
  'category-03': EDITORIAL_INK_PALETTE[2],
  'category-04': EDITORIAL_INK_PALETTE[3],
};

/** Resolve an editorial ink slot for any Category index (wraps cleanly past 8). */
export function getCategorySpine(index: number): CategorySpineTokens {
  const safe = Math.abs(Math.trunc(index)) % EDITORIAL_INK_PALETTE.length;
  return EDITORIAL_INK_PALETTE[safe];
}

/**
 * Resolve spine tokens for any Category slug. Known default categories keep
 * their fixed inks; future categories (05+) map deterministically by index or
 * trailing category number onto EDITORIAL_INK_PALETTE.
 */
export function resolveCategorySpine(slug: CategorySlug, index?: number): CategorySpineTokens {
  const fixed = CATEGORY_SPINE[slug];
  if (fixed) return fixed;
  if (typeof index === 'number' && Number.isFinite(index) && index >= 0) {
    return getCategorySpine(index);
  }
  const trailing = /(\d+)$/.exec(slug);
  if (trailing) {
    const parsed = Number.parseInt(trailing[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return getCategorySpine(parsed - 1);
    }
  }
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) | 0;
  }
  return getCategorySpine(hash);
}

/**
 * The details row names the person by the part they play in the Category:
 * a designer speaks, a musician is the artist, a filmmaker directs, and a
 * short-film maker is the creator.
 */
export const CATEGORY_CREDIT_LABEL: Record<string, string> = {
  'category-01': 'SPEAKER',
  'category-02': 'ARTIST',
  'category-03': 'DIRECTOR',
  'category-04': 'CREATOR',
};

/** Resolve the uppercase credit label for any Category. */
export function resolveCategoryCreditLabel(
  category?: Category | null,
  slug?: CategorySlug,
): string {
  const explicit = category?.creditLabel?.trim();
  if (explicit) return explicit.toUpperCase();
  const key = category?.slug ?? slug ?? '';
  return CATEGORY_CREDIT_LABEL[key] ?? 'CREATOR';
}
