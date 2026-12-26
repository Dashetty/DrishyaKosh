'use client';

import { memo, useCallback, useMemo, useState, type SyntheticEvent } from 'react';
import { thumbnailUrl, youtubeUrl, type Category, type Video } from '@/types';
import { categories } from '@/data/videos';
import { resolveCategoryCreditLabel, resolveCategorySpine } from '@/lib/reelTokens';
import {
  createThumbFallbackState,
  reduceThumbFallback,
  type ThumbFallbackState,
} from '@/lib/reelStateMachines';

/**
 * TicketFrame — the opened 80s/90s die-cut cinema ticket (ADR-0019).
 *
 * Desktop renders one horizontal die-cut piece of card: the picture bleeds to
 * the outer edge on the left, the textured cream archival paper stub sits on
 * the right with a crooked "ADMIT ONE" rubber stamp, spine perforation ticks,
 * and a vertical Category spine. Hovering WATCH ON YOUTUBE hinges the cream
 * stub gently along the dotted tear seam.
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

function PlayGlyph() {
  return (
    <svg className="ri-play-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8.5 5.5v13l10.5-6.5-10.5-6.5Z" fill="currentColor" />
    </svg>
  );
}

function TicketFrameBase({
  video,
  category,
  categoryIndex,
}: {
  video: Video;
  /** the ticket's category — resolved from the archive when omitted */
  category?: Category;
  /** optional display index for dynamic editorial ink slots (Category 05+) */
  categoryIndex?: number;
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

  return (
    <article
      className="relative mx-auto flex w-full justify-center"
      aria-label={`${video.title} — ${video.creator}, ${video.year}`}
    >
      {/* ── desktop: horizontal 80s/90s die-cut cinema ticket ────────────── */}
      <div className="ri-ticket-shell hidden w-full md:block">
        <a
          href={watchHref}
          target="_blank"
          rel="noopener noreferrer"
          draggable={false}
          className="ri-ticket-half ri-ticket-video duotone-paper"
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
          <span aria-hidden className="ri-ticket-play">
            <PlayGlyph />
          </span>
        </a>

        <div className="ri-ticket-half ri-ticket-paper">
          <span aria-hidden className="ri-ticket-ticks" />
          <div className="ri-ticket-spine">
            <div className={`absolute inset-0 mix-blend-multiply ${spine.chip}`} />
            <span
              className={`tk-spine-type relative font-meta tracking-[0.35em] ${spine.chipText} [writing-mode:vertical-rl] rotate-180 tabular-nums`}
            >
              CATEGORY {cat.number} · {cat.title.toUpperCase()}
            </span>
          </div>

          <div className="ri-take">
            <div className="ri-take-main">
              <div className="ri-take-head">
                <h3 className="ri-take-label">MY TAKE</h3>
                <span aria-hidden className="ri-take-rule" />
                <span className="ri-take-code">{video.catalogNumber}</span>
              </div>

              <blockquote className="ri-take-quote">
                <p className="ri-take-note">
                  <span aria-hidden className="ri-take-mark">
                    &ldquo;
                  </span>
                  {note}
                </p>
              </blockquote>

              <hr className="ri-take-divider" />

              <dl className="ri-take-meta">
                {metaRows.map(([k, v]) => (
                  <div key={k} className="ri-take-meta-cell">
                    <dt className="ri-take-meta-dt">{k}</dt>
                    <dd className="ri-take-meta-dd">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="ri-take-foot">
              <div className="ri-take-foot-row">
                <span className="ri-take-watch-shell">
                  <a
                    href={watchHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ri-take-watch"
                    aria-label={`Watch ${video.title} on YouTube, opens in a new tab`}
                  >
                    <span>WATCH ON YOUTUBE</span>
                    <span aria-hidden className="ri-take-watch-arrow">
                      ↗
                    </span>
                  </a>
                </span>
                <span aria-hidden className="ri-take-stamp">
                  ADMIT ONE
                </span>
              </div>
              <p className="ri-take-hint">Opens on YouTube</p>
            </div>
          </div>
        </div>

        <span aria-hidden className="ri-ticket-seam" />
      </div>

      {/* ── mobile: vertical 80s/90s die-cut cream paper ticket ────────── */}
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
            <PlayGlyph />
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

          <div className="flex flex-col gap-3 px-4 py-4">
            <div className="ri-take-head">
              <span className="ri-mobile-label">MY TAKE</span>
              <span aria-hidden className="ri-take-rule" />
              <span aria-hidden className="ri-mobile-stamp">
                ADMIT ONE
              </span>
            </div>

            <p className="font-quote text-[1rem] italic leading-relaxed text-ink">
              &ldquo;{note}&rdquo;
            </p>

            <hr className="ri-take-divider" />

            <dl className="ri-take-meta">
              {metaRows.map(([k, v]) => (
                <div key={k} className="ri-take-meta-cell">
                  <dt className="ri-take-meta-dt">{k}</dt>
                  <dd className="ri-take-meta-dd">{v}</dd>
                </div>
              ))}
            </dl>

            <div className="pt-2">
              <a
                href={watchHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Watch ${video.title} (${video.duration}), opens in a new tab`}
                className="ticket-stub ri-take-watch w-full"
              >
                <span>▶ WATCH ON YOUTUBE</span>
                <span aria-hidden className="ri-take-watch-arrow">
                  ↗
                </span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export const TicketFrame = memo(TicketFrameBase);
