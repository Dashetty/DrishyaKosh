'use client';

import { memo, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { thumbnailUrl, youtubeUrl, type Category, type Video } from '@/types';
import { categories } from '@/data/videos';
import { resolveCategoryCreditLabel, resolveCategorySpine } from '@/lib/reelTokens';

/**
 * TicketFrame — a Frame rendered as the MUMO-style ticket, in linear flow.
 *
 * Strip/deck: desktop wears the designed paper asset (public/card/
 * better-card.webp, aspect 3182/1113 @2×) with the category's spine
 * multiplied over the baked stub; the artwork fills the body panel flush
 * (fold → die-cut wedges); the right stub carries caption/quote/meta/WATCH.
 * Mobile keeps the compact dark ticket.
 *
 * Modal (the ReelIndex dialog, ADR-0019): one die-cut card. The picture runs
 * to the outer edge with no frame, both halves are masked by a shared round
 * bite, and the dashed tear line sits on the seam. Its picture and WATCH both
 * link out to YouTube — no player mounts here.
 *
 * Parallax layers carry data-parallax-rate (inactive until a driver mounts —
 * §6 of the dial revamp plan); they sit at rest offsets here. Entrance: the
 * old Frame's one-shot rise (reduced-motion gated).
 */

const PAPER = '/card/better-card.webp';

/** Custom WebP or maxresdefault may 404 — step down cleanly to hqdefault. */
export function useThumbFallback(youtubeId: string, thumbUrl?: string | null) {
  const candidates = thumbUrl
    ? [thumbUrl, thumbnailUrl(youtubeId, 'maxres'), thumbnailUrl(youtubeId, 'hq')]
    : [thumbnailUrl(youtubeId, 'maxres'), thumbnailUrl(youtubeId, 'hq')];
  const primary = candidates[0];
  const [state, setState] = useState({ key: primary, step: 0 });
  const step = state.key === primary ? state.step : 0;
  const src = candidates[Math.min(step, candidates.length - 1)];
  const onError = () => {
    setState((prev) => {
      const currentStep = prev.key === primary ? prev.step : 0;
      const nextStep = Math.min(currentStep + 1, candidates.length - 1);
      return nextStep === currentStep ? prev : { key: primary, step: nextStep };
    });
  };
  return { src, onError };
}

function TicketFrameBase({
  video,
  variant = 'strip',
  category,
  categoryIndex,
  tabbable = true,
}: {
  video: Video;
  /** "strip" = linear flow; "deck" = carousel slot; "modal" = ticket dialog */
  variant?: 'strip' | 'deck' | 'modal';
  /** the ticket's category — resolved from the archive when omitted */
  category?: Category;
  /** optional display index for dynamic editorial ink slots (Category 05+) */
  categoryIndex?: number;
  /** false for deck tickets behind the front card, which are out of reach */
  tabbable?: boolean;
}) {
  const isDeck = variant === 'deck';
  const isModal = variant === 'modal';
  const { src, onError } = useThumbFallback(video.youtubeId, video.thumbUrl);
  const spine = resolveCategorySpine(video.category, categoryIndex);
  const cat = category ?? categories.find((c) => c.slug === video.category) ?? categories[0];
  const note = video.note.trim() || video.curatorNote;
  const subgenre = video.subgenre.trim() || video.genre;
  const creditLabel = resolveCategoryCreditLabel(cat, video.category);
  const ref = useRef<HTMLElement>(null);

  /**
   * Deck variant marks the paper shell `data-deck-paper` + `container-type:
   * inline-size`: every deck-only hook class (tk-*) is then sized in cqw in
   * categoryCarousel.css, so the ticket's inner composition is locked to its
   * box at ANY deck size (plans/0007). The strip variant keeps its rem sizes.
   */

  // one-shot rise on first view (was Frame's entrance) — strip flow only:
  // the deck's slots are already inside the sticky stage, and the modal is
  // already centred in a dialog when it mounts
  useEffect(() => {
    if (isDeck || isModal) return;
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    gsap.registerPlugin(ScrollTrigger);
    const tween = gsap.fromTo(
      el,
      { y: 60 },
      {
        y: 0,
        ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 92%', once: true },
      },
    );
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [isDeck, isModal]);

  const watchBtn = (extra: string, label: string) => {
    const stub = `ticket-stub inline-block border border-bone/30 bg-ink/60 font-meta tracking-[0.35em] text-bone ${extra}`;

    // Deck tickets behind the front card: the stub is a printed mark, not a
    // control. A background click is the "bring this ticket forward" gesture,
    // and a focusable button here would put N ghost stops in the tab order
    // (its slot is aria-hidden, so it must not contain anything focusable).
    if (!tabbable) {
      return (
        <span aria-hidden className={`${stub} select-none`}>
          <span className="-me-[0.35em]">▶ WATCH</span>
        </span>
      );
    }

    return (
      <a
        href={youtubeUrl(video.youtubeId)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${label}, opens in a new tab`}
        className={`${stub} transition-[color,background-color,border-color,scale] duration-[180ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-amber hover:bg-amber hover:text-ink active:scale-[0.97]`}
      >
        <span className="-me-[0.35em]">▶ WATCH</span>
      </a>
    );
  };

  /** The printed half — shared by the in-flow ticket and the modal shell. */
  const stubBody = (
    <>
      <p className="tk-archive font-meta text-[0.55rem] tracking-[0.35em] text-ink/70">
        DRISHYAKOSH · ARCHIVE
      </p>

      {/* curator's quote */}
      <blockquote data-parallax-rate="25" className="tk-quote-block border-l border-amber/60 pl-4">
        <span
          aria-hidden
          className="tk-quote-mark font-display text-2xl leading-none text-amber/80"
        >
          &ldquo;
        </span>
        <p className="tk-quote mt-1 font-quote text-[0.88rem] italic leading-relaxed text-ink/85">
          {video.curatorNote}
        </p>
      </blockquote>

      {/* meta grid — MUMO's logistics rows */}
      <dl className="tk-meta mt-auto grid grid-cols-2 gap-x-4 gap-y-2">
        {[
          ['ARTIST', video.creator],
          ['YEAR', String(video.year)],
          ['GENRE', video.genre],
          ['RUNTIME', video.duration],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="tk-meta-dt font-meta text-[0.55rem] tracking-[0.3em] text-ink/70">
              {k}
            </dt>
            <dd className="tk-meta-dd truncate font-meta text-[0.6rem] tracking-[0.2em] text-ink/85 uppercase tabular-nums">
              {v}
            </dd>
          </div>
        ))}
      </dl>

      {/* WATCH — the price tab. It links straight out to the film on
          YouTube (ADR-0019), and stays type-small on purpose: a printed mark.
          The compact mobile ticket passes its own min-h-11. */}
      {watchBtn(
        'mt-3 self-end px-4 py-2 text-[0.58rem]',
        `Watch ${video.title} (${video.duration})`,
      )}
    </>
  );

  /**
   * The opened ticket's paper half is the curator's page, not a duplicate of
   * the list row: the note leads, the facts sit small under it, and one
   * YouTube link closes the panel. The fallbacks keep an unwritten note and
   * an unapproved sub-genre legible until the curator fills them in.
   */
  const modalBody = (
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
          {[
            [creditLabel, video.creator],
            ['YEAR', String(video.year)],
            ['SUB-GENRE', subgenre],
            ['RUNTIME', video.duration],
          ].map(([k, v]) => (
            <div key={k} className="ri-take-meta-cell">
              <dt className="ri-take-meta-dt">{k}</dt>
              <dd className="ri-take-meta-dd">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="ri-take-foot">
        <span className="ri-take-watch-shell">
          <a
            href={youtubeUrl(video.youtubeId)}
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
        <p className="ri-take-hint">Opens on YouTube</p>
      </div>
    </div>
  );

  return (
    <article
      ref={ref}
      className={`relative mx-auto flex justify-center ${
        isDeck || isModal ? 'w-full' : 'w-[calc(100vw-2.5rem)] md:w-[calc(100vw-5rem)]'
      }`}
      aria-label={`${video.title} — ${video.creator}, ${video.year}`}
    >
      {/* ── desktop: die-cut ticket ─────────────────────────────────────── */}
      {isModal ? (
        /* Modal ticket: one die-cut piece of card. The picture runs to the
           outer edge (no border, padding or inner frame), the cream stub
           carries the type, and a shared round-bite mask cuts the corner
           scallops through both halves so the seam reads as one tear line.
           The shadow sits on the shell: a mask would clip it on the halves. */
        <div className="ri-ticket-shell hidden w-full md:block">
          <a
            href={youtubeUrl(video.youtubeId)}
            target="_blank"
            rel="noopener noreferrer"
            className="ri-ticket-half ri-ticket-video duotone-paper"
            aria-label={`Watch ${video.title} on YouTube, opens in a new tab`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              onError={onError}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover"
            />
            <span aria-hidden className="ri-ticket-play">
              ▶
            </span>
          </a>

          <div className="ri-ticket-half ri-ticket-paper">
            <div className="ri-ticket-spine">
              <div className={`absolute inset-0 mix-blend-multiply ${spine.chip}`} />
              <span
                className={`tk-spine-type relative font-meta tracking-[0.35em] ${spine.chipText} [writing-mode:vertical-rl] rotate-180 tabular-nums`}
              >
                CATEGORY {cat.number} · {cat.title.toUpperCase()}
              </span>
            </div>
            {modalBody}
          </div>

          <span aria-hidden className="ri-ticket-seam" />
        </div>
      ) : (
        <div
          className={`relative hidden md:block md:aspect-[3182/1113] ${
            isDeck
              ? 'w-full max-w-none shadow-paper'
              : 'w-full max-w-[min(1420px,calc((100svh-11.5rem)*2.8589))] shadow-paper'
          }`}
          data-deck-paper={isDeck ? '' : undefined}
          style={isDeck ? { containerType: 'inline-size' } : undefined}
        >
          {/* Baked-asset geometry (measured @2×, % of 3182×1113):
            stub/crease 0–8.2/8.8%, punch-hole centers −0.66%W @ 12.1/87.0%H
            (r 1.62%W × 4.63%H), perforation slot center 67.3%W, wedge span
            65.9–68.6%W, corners ~square (≤2px @1×). The modal ticket no
            longer uses this inside-out silhouette — it cuts its own. */}
          {/* paper (die-cut silhouette, perforation slots + wedge cuts baked) */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={PAPER}
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full select-none"
          />

          {/* category color spine — multiply tint exactly over the baked stub
            column, masked with the punch holes. Hole mask is % of this
            wrapper's own box (wrapper = stub) so registration holds at any
            card width; this wrapper is ~8.17% of the shell's width, so
            hole radii rescale: 1.62/8.17 ≈ 19.8% of wrapper width */}
          <div
            className="absolute inset-y-0 left-0 w-[8.17%]"
            style={{
              maskImage:
                'radial-gradient(19.8% 4.63% at -8.1% 12.1%, transparent 98%, black 100%), radial-gradient(19.8% 4.63% at -8.1% 87%, transparent 98%, black 100%)',
              maskComposite: 'intersect',
              WebkitMaskImage:
                'radial-gradient(19.8% 4.63% at -8.1% 12.1%, transparent 98%, black 100%), radial-gradient(19.8% 4.63% at -8.1% 87%, transparent 98%, black 100%)',
              WebkitMaskComposite: 'source-in',
            }}
          >
            <div className={`${spine.chip} absolute inset-0 mix-blend-multiply`} />
            {/* live spine type — ink on chip, reads bottom-to-top like the inspo */}
            <span
              className={`tk-spine-type absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-meta tracking-[0.35em] ${spine.chipText} [writing-mode:vertical-rl] rotate-180 tabular-nums`}
            >
              CATEGORY {cat.number} · {cat.title.toUpperCase()}
            </span>
          </div>

          {/* artwork — full-bleed across the body panel: the panel IS the
            frame. Bounds: the stub crease (left, ~8.8%, the dark seam stays
            visible as the fold), the die-cut wedge slots (right, 65.9%+),
            full height. duotone-paper vignette separates on the cream edges */}
          <div className="absolute inset-y-0 left-[8.8%] right-[34.5%]">
            <div className="duotone-paper relative h-full w-full overflow-hidden outline outline-1 -outline-offset-1 outline-black/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                onError={onError}
                alt={`Thumbnail for ${video.title}`}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* stub — right of the baked perforation */}
          <div className="tk-stub absolute bottom-0 left-[67.9%] right-0 top-0 flex flex-col gap-3 py-[3%] pl-[2%] pr-[1.4%]">
            {stubBody}
          </div>
        </div>
      )}

      {/* ── mobile: compact dark ticket (landscape asset can't fold) ────── */}
      <div className="relative flex w-full flex-col rounded-[1rem] border border-hairline bg-ink-2 shadow-paper-compact md:hidden">
        <div
          className={`${spine.chip} relative flex h-9 w-full shrink-0 items-center justify-between rounded-[0.9rem] px-4`}
        >
          <span className="font-meta text-[0.55rem] tracking-[0.3em] text-ink tabular-nums">
            CATEGORY {cat.number} · {cat.title.toUpperCase()}
          </span>
          <span className="font-meta text-[0.55rem] tracking-[0.3em] text-ink tabular-nums">
            {video.catalogNumber}
          </span>
        </div>

        <div className="relative min-w-0 flex-1 p-2">
          <div className="relative w-full">
            <div className="duotone relative aspect-[16/10] w-full overflow-hidden rounded-[0.35rem] bg-ink outline outline-1 -outline-offset-1 outline-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                onError={onError}
                alt={`Thumbnail for ${video.title}`}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>

            {watchBtn(
              'absolute bottom-3 right-3 z-10 min-h-11 px-4 py-2 text-[0.58rem]',
              `Watch ${video.title} (${video.duration})`,
            )}
          </div>
        </div>

        <div className="relative flex shrink-0 flex-col gap-2 border-bone/25 px-4 pb-4 pt-3 max-md:border-dashed max-md:border-t">
          <p className="font-meta text-[0.55rem] tracking-[0.35em] text-smoke">
            DRISHYAKOSH · ARCHIVE
          </p>

          <details className="group/note">
            <summary className="flex w-fit list-none items-center gap-2 font-meta text-[0.55rem] tracking-[0.3em] text-smoke transition-colors group-open/note:text-amber [&::-webkit-details-marker]:hidden">
              CURATOR&apos;S NOTE{' '}
              <span aria-hidden className="transition-transform group-open/note:rotate-45">
                +
              </span>
            </summary>
            <p className="mt-2 font-quote text-sm italic leading-relaxed text-bone-dim">
              {video.curatorNote}
            </p>
          </details>

          <dl className="flex flex-col gap-1.5">
            {[
              ['ARTIST', video.creator],
              ['YEAR', String(video.year)],
              ['GENRE', video.genre],
              ['RUNTIME', video.duration],
            ].map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-3">
                <dt className="font-meta text-[0.55rem] tracking-[0.3em] text-smoke">{k}</dt>
                <dd className="max-w-[60%] truncate font-meta text-[0.58rem] tracking-[0.25em] text-bone-dim uppercase tabular-nums">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </article>
  );
}

/**
 * The deck renders every Reel more than once (wrap-around slots), and the
 * carousel re-renders on each Reel step (live-region state). Props are
 * referentially stable — `video` is a module object — so memo skips the
 * tickets that didn't change when only the front slot or its `tabbable` flag
 * did.
 */
export const TicketFrame = memo(TicketFrameBase);
