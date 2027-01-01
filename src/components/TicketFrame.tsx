'use client';

import { memo, useCallback, useMemo, useState, type SyntheticEvent } from 'react';
import { thumbnailUrl, youtubeUrl, type Category, type Video } from '@/types';
import { categories } from '@/data/videos';
import { resolveCategoryCreditLabel, resolveCategorySpine } from '@/lib/reelTokens';
import { ExternalLaunchIcon, PlayReelIcon } from '@/components/Icons';
import {
  createThumbFallbackState,
  reduceThumbFallback,
  type ThumbFallbackState,
} from '@/lib/reelStateMachines';

/**
 * TicketFrame — the opened 80s/90s die-cut cinema ticket (ADR-0019).
 *
 * Desktop renders one horizontal die-cut piece of card: the picture bleeds to
 * the outer edge on the left (57%), the textured cream archival paper stub sits
 * on the right (43%) with spine perforation ticks and a vertical Category spine.
 * Hovering WATCH ON YOUTUBE hinges the cream stub gently along the dotted tear seam.
 *
 * Mobile renders a vertical die-cut cream paper ticket (photo on top,
 * horizontal perforated tear seam, cream archival stub below).
 *
 * Both the picture and WATCH link straight out to YouTube in a new tab.
 */

/**
 * Custom WebP or maxresdefault may 404 — OR YouTube may return HTTP 200 with
 * its 120×90 grey placeholder instead of a 404. Detect both via onError and
 * onLoad (naturalWidth <= 120) and step down cleanly to hqdefault.
 */
export function useThumbFallback(youtubeId: string, thumbUrl?: string | null) {
  const candidates = useMemo(
    () =>
      thumbUrl
        ? [thumbUrl, thumbnailUrl(youtubeId, 'maxres'), thumbnailUrl(youtubeId, 'hq')]
        : [thumbnailUrl(youtubeId, 'maxres'), thumbnailUrl(youtubeId, 'hq')],
    [youtubeId, thumbUrl],
  );
  const primary = candidates[0];
  const [state, setState] = useState<ThumbFallbackState>(() => createThumbFallbackState(primary));
  const effective = state.key === primary ? state : createThumbFallbackState(primary);
  const src = candidates[Math.min(effective.index, candidates.length - 1)];

  const onError = useCallback(() => {
    setState((prev) =>
      reduceThumbFallback(prev, {
        type: 'FAIL',
        key: primary,
        candidateCount: candidates.length,
      }),
    );
  }, [primary, candidates.length]);

  const onLoad = useCallback(
    (e: SyntheticEvent<HTMLImageElement>) => {
      if (src.includes('maxres') && e.currentTarget.naturalWidth <= 120) {
        setState((prev) =>
          reduceThumbFallback(prev, {
            type: 'FAIL',
            key: primary,
            candidateCount: candidates.length,
          }),
        );
      } else {
        setState((prev) => reduceThumbFallback(prev, { type: 'RECOVER', key: primary }));
      }
    },
    [src, primary, candidates.length],
  );

  return { src, onError, onLoad };
}

function TicketFrameBase({
  video,
  category,
  categoryIndex,
  interactive = true,
}: {
  video: Video;
  /** the ticket's category — resolved from the archive when omitted */
  category?: Category;
  /** optional display index for dynamic editorial ink slots (Category 05+) */
  categoryIndex?: number;
  /** false renders a non-interactive preview inside side track buttons */
  interactive?: boolean;
}) {
  const { src, onError, onLoad } = useThumbFallback(video.youtubeId, video.thumbUrl);
  const spine = resolveCategorySpine(video.category, categoryIndex);
  const cat = category ?? categories.find((c) => c.slug === video.category) ?? categories[0];
  const note = video.note.trim() || video.curatorNote;
  const subgenre = video.subgenre.trim() || video.genre;
  const creditLabel = resolveCategoryCreditLabel(cat, video.category);
  const watchHref = youtubeUrl(video.youtubeId);

  const metaRows: Array<[string, string]> = [
    [creditLabel, video.creator],
    ['YEAR', String(video.year)],
    ['SUB-GENRE', subgenre],
    ['RUNTIME', video.duration],
  ];

  const shellClass = interactive ? 'ri-ticket-shell' : 'ri-ticket-preview-shell';
  const videoClass = interactive ? 'ri-ticket-video' : 'ri-ticket-preview-video';
  const paperClass = interactive ? 'ri-ticket-paper' : 'ri-ticket-preview-paper';

  const cardBody = (
    <>
      {/* ── desktop: horizontal 80s/90s die-cut cinema ticket ────────────── */}
      <span className={`${shellClass} hidden w-full md:grid`}>
        {interactive ? (
          <a
            href={watchHref}
            target="_blank"
            rel="noopener noreferrer"
            draggable={false}
            className={`ri-ticket-half ${videoClass} duotone-paper`}
            aria-label={`Watch ${video.title} on YouTube, opens in a new tab`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              width={1280}
              height={720}
              onError={onError}
              onLoad={onLoad}
              alt=""
              loading="eager"
              decoding="sync"
              draggable={false}
              className="h-full w-full object-cover"
            />
          </a>
        ) : (
          <span className={`ri-ticket-half ${videoClass} duotone-paper`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              width={1280}
              height={720}
              onError={onError}
              onLoad={onLoad}
              alt=""
              loading="eager"
              decoding="sync"
              draggable={false}
              className="h-full w-full object-cover"
            />
          </span>
        )}

        <span className={`ri-ticket-half ${paperClass}`}>
          <span aria-hidden className="ri-ticket-ticks" />
          <span className="ri-ticket-spine">
            <span className={`absolute inset-0 mix-blend-multiply ${spine.chip}`} />
            <span
              className={`tk-spine-type relative font-meta tracking-[0.35em] ${spine.chipText} [writing-mode:vertical-rl] rotate-180 tabular-nums`}
            >
              CATEGORY {cat.number} · {cat.title.toUpperCase()}
            </span>
          </span>

          <span className="ri-take">
            <span className="ri-take-main">
              <span className="ri-take-head">
                {interactive ? (
                  <h3 className="ri-take-label">MY TAKE</h3>
                ) : (
                  <span className="ri-take-label">MY TAKE</span>
                )}
                <span className="ri-take-code">{video.catalogNumber}</span>
              </span>

              {interactive ? (
                <blockquote className="ri-take-quote">
                  <p className="ri-take-note">
                    <span aria-hidden className="ri-take-mark">
                      &ldquo;
                    </span>
                    {note}
                  </p>
                </blockquote>
              ) : (
                <span className="ri-take-quote block">
                  <span className="ri-take-note block">
                    <span aria-hidden className="ri-take-mark">
                      &ldquo;
                    </span>
                    {note}
                  </span>
                </span>
              )}

              {interactive ? (
                <dl className="ri-take-meta">
                  {metaRows.map(([k, v]) => (
                    <div key={k} className="ri-take-meta-cell">
                      <dt className="ri-take-meta-dt">{k}</dt>
                      <dd className="ri-take-meta-dd">{v}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <span className="ri-take-meta">
                  {metaRows.map(([k, v]) => (
                    <span key={k} className="ri-take-meta-cell">
                      <span className="ri-take-meta-dt">{k}</span>
                      <span className="ri-take-meta-dd">{v}</span>
                    </span>
                  ))}
                </span>
              )}
            </span>

            <span className="ri-take-foot">
              <span className="ri-take-watch-shell">
                {interactive ? (
                  <a
                    href={watchHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ri-take-watch"
                    aria-label={`Watch ${video.title} on YouTube, opens in a new tab`}
                  >
                    <span>WATCH ON YOUTUBE</span>
                    <span aria-hidden className="ri-take-watch-arrow">
                      <ExternalLaunchIcon className="size-3.5" />
                    </span>
                  </a>
                ) : (
                  <span className="ri-take-watch">
                    <span>WATCH ON YOUTUBE</span>
                    <span aria-hidden className="ri-take-watch-arrow">
                      <ExternalLaunchIcon className="size-3.5" />
                    </span>
                  </span>
                )}
              </span>
            </span>
          </span>
        </span>

        <span aria-hidden className="ri-ticket-seam" />
      </span>

      {/* ── mobile: vertical 80s/90s die-cut cream paper ticket (subgrid rows) ── */}
      {interactive ? (
        <div className="ri-mobile-ticket md:hidden">
          <a
            href={watchHref}
            target="_blank"
            rel="noopener noreferrer"
            className="ri-mobile-half ri-mobile-video duotone-paper"
            aria-label={`Watch ${video.title} on YouTube, opens in a new tab`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              width={1280}
              height={720}
              onError={onError}
              onLoad={onLoad}
              alt={`Thumbnail for ${video.title}`}
              loading="eager"
              decoding="sync"
              draggable={false}
              className="h-full w-full object-cover"
            />
            <span aria-hidden className="ri-mobile-play">
              <PlayReelIcon />
            </span>
          </a>

          <span aria-hidden className="ri-mobile-seam" />

          <div className="ri-mobile-half ri-mobile-paper">
            <div
              className={`ri-mobile-chip ${spine.chip} relative flex min-h-8 w-full items-center justify-between gap-2 px-4 py-1.5`}
            >
              <span
                className={`min-w-0 font-meta text-[0.72rem] leading-tight tracking-[0.22em] ${spine.chipText} uppercase`}
              >
                {cat.title}
              </span>
              <span
                className={`shrink-0 font-meta text-[0.72rem] leading-none tracking-[0.18em] ${spine.chipText} opacity-75 tabular-nums`}
              >
                {cat.number}
              </span>
            </div>

            <div className="ri-mobile-title px-4 pt-3.5">
              <h3 className="m-0 font-display text-[1.14rem] leading-[1.14] font-medium tracking-[-0.01em] text-ink uppercase text-balance">
                {video.title}
              </h3>
            </div>

            <div className="ri-mobile-take px-4 pt-3">
              <div className="border-t border-ink/12 pt-2.5">
                <span className="mb-1.5 block font-meta text-[0.625rem] leading-none tracking-[0.2em] text-ink/50 uppercase">
                  MY TAKE
                </span>
                <p className="m-0 select-text font-quote text-[1rem] leading-[1.46] italic text-ink/90 text-pretty">
                  <span aria-hidden className="mr-0.5 not-italic text-amber">
                    &ldquo;
                  </span>
                  {note}&rdquo;
                </p>
              </div>
            </div>

            <div className="ri-mobile-foot px-4 pt-3 pb-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-dashed border-ink/20 pt-2.5">
                <span className="min-w-0 font-body text-[0.8125rem] font-medium text-ink">
                  {video.creator}
                </span>
                <span className="shrink-0 font-meta text-[0.72rem] tracking-[0.08em] text-ink/65 tabular-nums">
                  {video.year} · {video.duration}
                </span>
              </div>

              <div className="mt-2.5">
                <a
                  href={watchHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Watch ${video.title} (${video.duration}), opens in a new tab`}
                  className="ticket-stub ri-take-watch w-full"
                >
                  <span>WATCH ON YOUTUBE</span>
                  <span aria-hidden className="ri-take-watch-arrow">
                    <ExternalLaunchIcon className="size-3.5" />
                  </span>
                </a>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <span className="ri-mobile-ticket-preview md:hidden">
          <span className="ri-mobile-half ri-mobile-video duotone-paper">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              width={1280}
              height={720}
              onError={onError}
              onLoad={onLoad}
              alt=""
              loading="eager"
              decoding="sync"
              draggable={false}
              className="h-full w-full object-cover"
            />
            <span aria-hidden className="ri-mobile-play">
              <PlayReelIcon />
            </span>
          </span>

          <span aria-hidden className="ri-mobile-seam" />

          <span className="ri-mobile-half ri-mobile-paper">
            <span
              className={`ri-mobile-chip ${spine.chip} relative flex min-h-8 w-full items-center justify-between gap-2 px-4 py-1.5`}
            >
              <span
                className={`min-w-0 font-meta text-[0.72rem] leading-tight tracking-[0.22em] ${spine.chipText} uppercase`}
              >
                {cat.title}
              </span>
              <span
                className={`shrink-0 font-meta text-[0.72rem] leading-none tracking-[0.18em] ${spine.chipText} opacity-75 tabular-nums`}
              >
                {cat.number}
              </span>
            </span>

            <span className="ri-mobile-title block px-4 pt-3.5">
              <span className="m-0 block font-display text-[1.14rem] leading-[1.14] font-medium tracking-[-0.01em] text-ink uppercase text-balance">
                {video.title}
              </span>
            </span>

            <span className="ri-mobile-take block px-4 pt-3">
              <span className="block border-t border-ink/12 pt-2.5">
                <span className="mb-1.5 block font-meta text-[0.625rem] leading-none tracking-[0.2em] text-ink/50 uppercase">
                  MY TAKE
                </span>
                <span className="m-0 block font-quote text-[1rem] leading-[1.46] italic text-ink/90 text-pretty">
                  <span aria-hidden className="mr-0.5 not-italic text-amber">
                    &ldquo;
                  </span>
                  {note}&rdquo;
                </span>
              </span>
            </span>

            <span className="ri-mobile-foot block px-4 pt-3 pb-4">
              <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-dashed border-ink/20 pt-2.5">
                <span className="min-w-0 font-body text-[0.8125rem] font-medium text-ink">
                  {video.creator}
                </span>
                <span className="shrink-0 font-meta text-[0.72rem] tracking-[0.08em] text-ink/65 tabular-nums">
                  {video.year} · {video.duration}
                </span>
              </span>

              <span className="mt-2.5 block">
                <span className="ticket-stub ri-take-watch w-full">
                  <span>WATCH ON YOUTUBE</span>
                  <span aria-hidden className="ri-take-watch-arrow">
                    <ExternalLaunchIcon className="size-3.5" />
                  </span>
                </span>
              </span>
            </span>
          </span>
        </span>
      )}
    </>
  );

  if (!interactive) {
    return (
      <span className="ri-ticket-frame-root relative mx-auto flex w-full justify-center" aria-hidden="true">
        {cardBody}
      </span>
    );
  }

  return (
    <article
      className="ri-ticket-frame-root relative mx-auto flex w-full justify-center"
      aria-label={`${video.title} — ${video.creator}, ${video.year}`}
    >
      {cardBody}
    </article>
  );
}

export const TicketFrame = memo(TicketFrameBase);
