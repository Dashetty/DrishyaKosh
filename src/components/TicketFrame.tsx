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
      <span className={`${shellClass} hidden w-full md:block`}>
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
              decoding="async"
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
              decoding="async"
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

      {/* ── mobile: vertical 80s/90s die-cut cream paper ticket ────────── */}
      {interactive && (
        <div className="ri-mobile-ticket flex w-full flex-col md:hidden">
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
              decoding="async"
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
              className={`${spine.chip} relative flex h-9 w-full shrink-0 items-center justify-between px-4`}
            >
              <span
                className={`font-meta text-[0.75rem] tracking-[0.24em] ${spine.chipText} tabular-nums`}
              >
                CATEGORY {cat.number} · {cat.title.toUpperCase()}
              </span>
              <span
                className={`font-meta text-[0.75rem] tracking-[0.2em] ${spine.chipText} tabular-nums`}
              >
                {video.catalogNumber}
              </span>
            </div>

            <div className="flex flex-col gap-4 px-4 py-4">
              <div className="ri-take-head">
                <span className="ri-mobile-label">MY TAKE</span>
                <span className="ri-take-code">{video.catalogNumber}</span>
              </div>

              <p className="font-quote text-[1.0625rem] leading-[1.44] text-ink text-pretty">
                &ldquo;{note}&rdquo;
              </p>

              <dl className="ri-take-meta">
                {metaRows.map(([k, v]) => (
                  <div key={k} className="ri-take-meta-cell">
                    <dt className="ri-take-meta-dt">{k}</dt>
                    <dd className="ri-take-meta-dd">{v}</dd>
                  </div>
                ))}
              </dl>

              <div className="pt-1">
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
      )}
    </>
  );

  if (!interactive) {
    return (
      <span className="relative mx-auto flex w-full justify-center" aria-hidden="true">
        {cardBody}
      </span>
    );
  }

  return (
    <article
      className="relative mx-auto flex w-full justify-center"
      aria-label={`${video.title} — ${video.creator}, ${video.year}`}
    >
      {cardBody}
    </article>
  );
}

export const TicketFrame = memo(TicketFrameBase);
