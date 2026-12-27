'use client';

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import gsap from 'gsap';
import type { Category, Video } from '@/types';
import { resolveCategorySpine } from '@/lib/reelTokens';
import {
  INITIAL_TRACK_DRAG_STATE,
  clampTrackOffset,
  computeTrackSnapDelta,
  reduceTrackDragState,
  type ClosingTicketSnapshot,
  type TrackDragState,
} from '@/lib/reelStateMachines';
import { useLenisInstance } from '@/lib/smooth-scroll';
import { TicketFrame, useThumbFallback } from './TicketFrame';

function NavArrow({ dir }: { dir: 'prev' | 'next' }) {
  return (
    <svg className="ri-nav-arrow" viewBox="0 0 24 16" aria-hidden="true" focusable="false">
      <path
        d={dir === 'prev' ? 'M23 8H2M8 2 2 8l6 6' : 'M1 8h21M16 2l6 6-6 6'}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

// Continuous ticket strip: 12-vertex perimeter order shared by straight & crumpled presets.
const STRAIGHT_POLY: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [33, 0],
  [67, 0],
  [100, 0],
  [100, 28],
  [100, 54],
  [100, 78],
  [100, 100],
  [67, 100],
  [33, 100],
  [0, 100],
  [0, 50],
];

const CRUMPLED_POLYS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [
    [5, 4],
    [36, 0],
    [72, 7],
    [97, 2],
    [91, 29],
    [100, 52],
    [93, 79],
    [98, 96],
    [64, 92],
    [31, 100],
    [4, 94],
    [11, 48],
  ],
  [
    [2, 7],
    [31, 2],
    [63, 0],
    [93, 8],
    [100, 31],
    [92, 56],
    [99, 82],
    [92, 98],
    [68, 95],
    [29, 91],
    [8, 99],
    [1, 46],
  ],
  [
    [8, 2],
    [39, 8],
    [70, 1],
    [99, 5],
    [94, 25],
    [89, 53],
    [97, 74],
    [95, 97],
    [62, 99],
    [35, 90],
    [2, 95],
    [9, 52],
  ],
  [
    [4, 9],
    [34, 0],
    [65, 9],
    [96, 3],
    [99, 34],
    [91, 58],
    [98, 84],
    [90, 96],
    [66, 91],
    [32, 99],
    [7, 92],
    [0, 51],
  ],
  [
    [7, 3],
    [38, 6],
    [69, 0],
    [94, 10],
    [90, 27],
    [99, 49],
    [91, 77],
    [97, 98],
    [61, 93],
    [28, 97],
    [5, 89],
    [10, 44],
  ],
  [
    [1, 5],
    [32, 1],
    [68, 6],
    [98, 1],
    [95, 32],
    [88, 55],
    [100, 79],
    [93, 95],
    [70, 99],
    [34, 92],
    [3, 98],
    [8, 49],
  ],
];

function buildMorphClipPath(presetIndex: number, factor: number): string {
  if (factor <= 0.01) return 'none';
  const target = CRUMPLED_POLYS[presetIndex % CRUMPLED_POLYS.length];
  const clamped = Math.min(1, factor);
  const pts = STRAIGHT_POLY.map(([sx, sy], i) => {
    const [tx, ty] = target[i];
    const x = sx + (tx - sx) * clamped;
    const y = sy + (ty - sy) * clamped;
    return `${x.toFixed(1)}% ${y.toFixed(1)}%`;
  }).join(', ');
  return `polygon(${pts})`;
}

const TRACK_OFFSETS = [-2, -1, 0, 1, 2] as const;

type RenderedTicket = ClosingTicketSnapshot<Video>;

const SideTicketCard = memo(function SideTicketCard({
  video,
  category,
  categoryIndex,
  slotOffset,
  onCardMount,
}: {
  video: Video;
  category: Category;
  categoryIndex: number;
  slotOffset?: number;
  onCardMount?: (offset: number, el: HTMLElement | null) => void;
}) {
  const { src, onError, onLoad } = useThumbFallback(video.youtubeId, video.thumbUrl);
  const spine = resolveCategorySpine(video.category, categoryIndex);
  const note = video.note.trim() || video.curatorNote;
  const setCardRef = useCallback(
    (el: HTMLSpanElement | null) => {
      if (slotOffset !== undefined && onCardMount) {
        onCardMount(slotOffset, el);
      }
    },
    [slotOffset, onCardMount],
  );

  return (
    <span ref={setCardRef} className="ri-side-card" data-slot-card="">
      <span className="ri-side-media duotone-paper">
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
      <span className="ri-side-paper">
        <span className="ri-side-meta">
          <span className="ri-side-head">
            <span>MY TAKE</span>
            <span className="ri-side-code">{video.catalogNumber}</span>
          </span>
          <span className="ri-side-quote font-quote">&ldquo;{note}&rdquo;</span>
          <span className="ri-side-title font-display">{video.title}</span>
        </span>
        <span className={`ri-side-spine ${spine.chip}`}>
          <span className={`ri-side-spine-type font-meta ${spine.chipText}`}>
            CATEGORY {category.number} · {category.title.toUpperCase()}
          </span>
        </span>
      </span>
    </span>
  );
});

export function TicketDialog({
  videos,
  categoriesBySlug,
  categoryIndexBySlug,
  fallbackCategory,
  index,
  stepDelta,
  seq,
  closing,
  reduced,
  onStep,
  onClose,
  onExitDone,
}: {
  videos: Video[];
  categoriesBySlug: Map<string, Category>;
  categoryIndexBySlug: Map<string, number>;
  fallbackCategory: Category;
  index: number;
  stepDelta: number;
  seq: number;
  closing: RenderedTicket | null;
  reduced: boolean;
  onStep: (nextIndex: number, delta: number) => void;
  onClose: () => void;
  onExitDone: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<Map<number, HTMLElement>>(new Map());
  const slotCardRefs = useRef<Map<number, HTMLElement>>(new Map());
  const trackXRef = useRef(0);
  const strideRef = useRef(0);
  const boilFrameRef = useRef(0);
  const lastBoilAtRef = useRef(0);
  const dragResidualRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const suppressClickTimerRef = useRef<number | null>(null);
  const dragPointerTargetRef = useRef<HTMLElement | null>(null);
  const dragStateRef = useRef<TrackDragState>(INITIAL_TRACK_DRAG_STATE);
  const snapTweenRef = useRef<gsap.core.Tween | null>(null);

  const registerSlotCard = useCallback((offset: number, el: HTMLElement | null) => {
    if (el) slotCardRefs.current.set(offset, el);
    else slotCardRefs.current.delete(offset);
  }, []);

  const cleanupDrag = useCallback(() => {
    snapTweenRef.current?.kill();
    snapTweenRef.current = null;
    if (suppressClickTimerRef.current !== null) {
      window.clearTimeout(suppressClickTimerRef.current);
      suppressClickTimerRef.current = null;
    }
    suppressClickRef.current = false;
    const currentDrag = dragStateRef.current;
    const target = dragPointerTargetRef.current;
    if (target) {
      delete target.dataset.dragging;
      if (
        (currentDrag.kind === 'armed' || currentDrag.kind === 'dragging') &&
        target.hasPointerCapture?.(currentDrag.pointerId)
      ) {
        target.releasePointerCapture(currentDrag.pointerId);
      }
      dragPointerTargetRef.current = null;
    }
    dragStateRef.current = reduceTrackDragState(currentDrag, { type: 'RESET' });
  }, []);

  const lenis = useLenisInstance();
  const video = index >= 0 ? videos[index] : null;
  const open = !!video;

  const measureStride = useCallback(() => {
    const track = trackRef.current;
    if (!track) return 0;
    const centerSlot = slotRefs.current.get(0);
    if (!centerSlot) return 0;
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const width = centerSlot.offsetWidth;
    const stride = width > 0 ? width + gap : 0;
    strideRef.current = stride;
    return stride;
  }, []);

  const applyTrackVisuals = useCallback(
    (trackX: number, isMoving: boolean) => {
      const track = trackRef.current;
      if (!track) return;
      const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
      if (!isDesktop || reduced) {
        gsap.set(track, { x: 0, force3D: true });
        for (const offset of TRACK_OFFSETS) {
          const el = slotRefs.current.get(offset);
          if (!el) continue;
          el.style.transform = '';
          el.style.opacity = offset === 0 ? '1' : '0.62';
          const card = slotCardRefs.current.get(offset);
          if (card) card.style.clipPath = 'none';
        }
        return;
      }

      const stride = strideRef.current || measureStride();
      if (stride <= 0) return;

      gsap.set(track, { x: trackX, force3D: true });

      if (isMoving) {
        const now = performance.now();
        if (now - lastBoilAtRef.current >= 100) {
          boilFrameRef.current = (boilFrameRef.current + 1) % CRUMPLED_POLYS.length;
          lastBoilAtRef.current = now;
        }
      }

      for (const offset of TRACK_OFFSETS) {
        const el = slotRefs.current.get(offset);
        if (!el) continue;
        const pos = offset * stride + trackX;
        const dist = Math.min(1.4, Math.abs(pos) / stride);
        const crumple = Math.max(0, Math.min(1, (dist - 0.04) / 0.82));
        const scale = 1 - 0.13 * crumple;
        const opacity = offset === 0 && crumple < 0.02 ? 1 : 1 - 0.42 * crumple;
        const tilt = pos === 0 ? 0 : Math.sign(pos) * 1.3 * crumple;

        if (offset === 0 && crumple < 0.01 && !isMoving) {
          el.style.transform = '';
          el.style.opacity = '1';
        } else {
          el.style.transform = `scale(${scale.toFixed(4)}) rotate(${tilt.toFixed(2)}deg)`;
          el.style.opacity = opacity.toFixed(3);
        }

        const card = slotCardRefs.current.get(offset);
        if (card) {
          if (crumple <= 0.01) {
            card.style.clipPath = 'none';
          } else {
            const preset = (boilFrameRef.current + offset + 6) % CRUMPLED_POLYS.length;
            card.style.clipPath = buildMorphClipPath(preset, crumple);
          }
        }
      }
    },
    [measureStride, reduced],
  );

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg || !open) return;
    const returnFocus = document.activeElement as HTMLElement | null;
    if (!dlg.open) dlg.showModal();
    measureStride();
    applyTrackVisuals(trackXRef.current, false);
    const root = document.documentElement;
    root.classList.add('projector-hold');
    const nativeLock = !lenis;
    if (nativeLock) root.classList.add('projector-hold-native');
    lenis?.stop();

    return () => {
      if (dlg.open) dlg.close();
      root.classList.remove('projector-hold', 'projector-hold-native');
      lenis?.start();
      returnFocus?.focus?.();
    };
  }, [open, lenis, measureStride, applyTrackVisuals]);

  // Safety cleanup when closing under reduced motion or if transitionend is skipped.
  useEffect(() => {
    if (open || !closing) return;
    const timer = window.setTimeout(onExitDone, 260);
    return () => window.clearTimeout(timer);
  }, [open, closing, onExitDone]);

  const step = useCallback(
    (delta: number) => {
      if (!videos.length) return;
      onStep((index + delta + videos.length) % videos.length, delta);
    },
    [index, onStep, videos.length],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        dragResidualRef.current = null;
        step(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        dragResidualRef.current = null;
        step(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, step]);

  // Re-measure stride on resize when dialog is open.
  useEffect(() => {
    if (!open) return;
    const onResize = () => {
      measureStride();
      applyTrackVisuals(trackXRef.current, false);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [open, measureStride, applyTrackVisuals]);

  // Kill snap tween, suppressClick timer, and pointer capture on close/unmount.
  useEffect(() => {
    if (!open) {
      cleanupDrag();
      return;
    }
    return () => {
      cleanupDrag();
    };
  }, [open, cleanupDrag]);

  const shown: RenderedTicket | null = video
    ? { video, index, total: videos.length, stepDelta, seq }
    : closing;

  const shownSeq = shown?.seq ?? 0;
  const shownDelta = shown?.stepDelta ?? 0;

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage || !open) return;

    snapTweenRef.current?.kill();
    snapTweenRef.current = null;
    measureStride();

    const ctx = gsap.context(() => {
      if (shownSeq === 0 || reduced || shownDelta === 0) {
        trackXRef.current = 0;
        dragResidualRef.current = null;
        applyTrackVisuals(0, false);
        if (reduced && shownSeq > 0) {
          const active = stage.querySelector<HTMLElement>('[data-ticket-active]');
          if (active) {
            gsap.fromTo(
              active,
              { opacity: 0 },
              { opacity: 1, duration: 0.14, ease: 'power2.out', clearProps: 'opacity' },
            );
          }
        }
        return;
      }

      const stride = strideRef.current || measureStride();
      const residual = dragResidualRef.current;
      dragResidualRef.current = null;

      const isDragRelease = residual !== null;
      const startX = isDragRelease
        ? Math.max(-stride, Math.min(stride, residual + shownDelta * stride))
        : shownDelta * stride;

      const proxy = { x: startX };
      trackXRef.current = startX;
      applyTrackVisuals(startX, true);

      gsap.to(proxy, {
        x: 0,
        duration: isDragRelease ? 0.72 : 1.15,
        ease: isDragRelease ? 'power3.out' : 'power2.inOut',
        onUpdate: () => {
          trackXRef.current = proxy.x;
          applyTrackVisuals(proxy.x, true);
        },
        onComplete: () => {
          trackXRef.current = 0;
          applyTrackVisuals(0, false);
        },
      });
    }, stageRef);

    return () => {
      ctx.revert();
      trackXRef.current = 0;
    };
  }, [open, shownSeq, shownDelta, reduced, measureStride, applyTrackVisuals]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || reduced || videos.length <= 1 || window.innerWidth < 768) return;
    dragPointerTargetRef.current = e.currentTarget;
    dragStateRef.current = reduceTrackDragState(dragStateRef.current, {
      type: 'POINTER_DOWN',
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      offset: trackXRef.current,
      now: performance.now(),
    });
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const prev = dragStateRef.current;
    if ((prev.kind !== 'armed' && prev.kind !== 'dragging') || e.pointerId !== prev.pointerId) {
      return;
    }
    const next = reduceTrackDragState(prev, {
      type: 'POINTER_MOVE',
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      now: performance.now(),
    });
    dragStateRef.current = next;
    if (next.kind !== 'dragging') return;

    if (prev.kind === 'armed') {
      suppressClickRef.current = true;
      snapTweenRef.current?.kill();
      snapTweenRef.current = null;
      e.currentTarget.dataset.dragging = 'true';
      e.currentTarget.setPointerCapture(e.pointerId);
    }

    const stride = strideRef.current || measureStride();
    const nextX = clampTrackOffset(next.startOffset, e.clientX - next.startX, stride);
    trackXRef.current = nextX;
    applyTrackVisuals(nextX, true);
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const prev = dragStateRef.current;
    if ((prev.kind !== 'armed' && prev.kind !== 'dragging') || e.pointerId !== prev.pointerId) {
      return;
    }
    delete e.currentTarget.dataset.dragging;
    dragPointerTargetRef.current = null;

    if (prev.kind === 'armed') {
      dragStateRef.current = reduceTrackDragState(prev, {
        type: 'POINTER_RELEASE',
        pointerId: e.pointerId,
        willSettle: false,
      });
      return;
    }

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const stride = strideRef.current || measureStride();
    const delta = computeTrackSnapDelta(trackXRef.current, prev.velocity, stride);
    dragStateRef.current = reduceTrackDragState(prev, {
      type: 'POINTER_RELEASE',
      pointerId: e.pointerId,
      willSettle: delta === 0,
    });

    if (delta !== 0) {
      dragResidualRef.current = trackXRef.current;
      step(delta);
    } else {
      const proxy = { x: trackXRef.current };
      snapTweenRef.current = gsap.to(proxy, {
        x: 0,
        duration: 0.55,
        ease: 'power3.out',
        onUpdate: () => {
          trackXRef.current = proxy.x;
          applyTrackVisuals(proxy.x, true);
        },
        onComplete: () => {
          trackXRef.current = 0;
          applyTrackVisuals(0, false);
          snapTweenRef.current = null;
          dragStateRef.current = reduceTrackDragState(dragStateRef.current, {
            type: 'SETTLE_COMPLETE',
          });
        },
      });
    }

    if (suppressClickTimerRef.current !== null) {
      window.clearTimeout(suppressClickTimerRef.current);
    }
    suppressClickTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      suppressClickTimerRef.current = null;
    }, 0);
  };

  const activeCategory = shown
    ? (categoriesBySlug.get(shown.video.category) ?? fallbackCategory)
    : fallbackCategory;
  const activeCategoryIdx = shown ? (categoryIndexBySlug.get(shown.video.category) ?? 0) : 0;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (
          e.target === dialogRef.current ||
          (e.target instanceof HTMLElement && e.target.hasAttribute('data-dialog-backdrop'))
        ) {
          onClose();
        }
      }}
      onTransitionEnd={(e) => {
        if (e.target === dialogRef.current && !open && closing) {
          onExitDone();
        }
      }}
      aria-label={shown ? `Ticket for ${shown.video.title}` : undefined}
      className="ri-dialog w-[min(88rem,94vw)] max-h-[92svh] overflow-y-auto overscroll-contain border-0 bg-transparent p-0 text-bone md:h-[100svh] md:max-h-none md:w-screen md:max-w-none md:overflow-hidden"
    >
      {shown && (
        <div className="ri-dialog-layout pointer-events-none flex flex-col items-center justify-center gap-5 md:h-full md:w-full">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onClickCapture={(e) => {
              if (suppressClickRef.current) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            className="ri-stage-viewport pointer-events-auto relative w-full"
          >
            <div ref={trackRef} className="ri-track">
              {TRACK_OFFSETS.map((offset) => {
                if (offset !== 0 && videos.length <= 1) return null;
                const slotIdx = (shown.index + offset + videos.length) % videos.length;
                const slotVideo = videos[slotIdx];
                const slotCategory =
                  categoriesBySlug.get(slotVideo.category) ?? fallbackCategory;
                const slotCategoryIdx = categoryIndexBySlug.get(slotVideo.category) ?? 0;

                if (offset === 0) {
                  return (
                    <div
                      key={`slot-0-${shown.video.id}`}
                      ref={(el) => {
                        if (el) slotRefs.current.set(0, el);
                        else slotRefs.current.delete(0);
                      }}
                      data-track-slot="0"
                      data-ticket-active=""
                      className="ri-track-slot ri-track-slot--center"
                    >
                      <div
                        ref={(el) => registerSlotCard(0, el)}
                        data-slot-card=""
                        className="ri-center-card"
                      >
                        <TicketFrame
                          video={shown.video}
                          category={activeCategory}
                          categoryIndex={activeCategoryIdx}
                        />
                      </div>
                    </div>
                  );
                }

                const isPrev = offset === -1;
                const isNext = offset === 1;

                return (
                  <div
                    key={`slot-${offset}-${slotVideo.id}`}
                    ref={(el) => {
                      if (el) slotRefs.current.set(offset, el);
                      else slotRefs.current.delete(offset);
                    }}
                    data-track-slot={offset}
                    className="ri-track-slot ri-track-slot--side hidden md:block"
                  >
                    {isPrev || isNext ? (
                      <button
                        type="button"
                        data-ticket-peek={isPrev ? 'prev' : 'next'}
                        onClick={() => {
                          dragResidualRef.current = null;
                          step(offset);
                        }}
                        aria-label={
                          isPrev
                            ? `Previous Reel: ${slotVideo.title}`
                            : `Next Reel: ${slotVideo.title}`
                        }
                        className="ri-side-btn"
                      >
                        <SideTicketCard
                          video={slotVideo}
                          category={slotCategory}
                          categoryIndex={slotCategoryIdx}
                          slotOffset={offset}
                          onCardMount={registerSlotCard}
                        />
                      </button>
                    ) : (
                      <div aria-hidden="true" className="ri-side-buffer">
                        <SideTicketCard
                          video={slotVideo}
                          category={slotCategory}
                          categoryIndex={slotCategoryIdx}
                          slotOffset={offset}
                          onCardMount={registerSlotCard}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <nav className="ri-dialog-nav pointer-events-auto" aria-label="Move through the Reels">
            <button
              type="button"
              onClick={() => {
                dragResidualRef.current = null;
                step(-1);
              }}
              aria-label="Previous Reel"
              data-dir="prev"
              className="ri-nav-btn"
            >
              <NavArrow dir="prev" />
            </button>
            <span className="ri-nav-count">
              {String(shown.index + 1).padStart(2, '0')} / {String(shown.total).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => {
                dragResidualRef.current = null;
                step(1);
              }}
              aria-label="Next Reel"
              data-dir="next"
              className="ri-nav-btn"
            >
              <NavArrow dir="next" />
            </button>
          </nav>

          <button
            type="button"
            onClick={onClose}
            className="sr-only focus-visible:not-sr-only focus-visible:pointer-events-auto focus-visible:fixed focus-visible:right-6 focus-visible:top-6 focus-visible:z-10 focus-visible:border focus-visible:border-bone/40 focus-visible:bg-ink-2 focus-visible:px-4 focus-visible:py-2 focus-visible:font-meta focus-visible:text-xs focus-visible:uppercase focus-visible:tracking-[0.2em] focus-visible:text-bone focus-visible:outline-2 focus-visible:outline-bone"
          >
            Close ticket
          </button>
        </div>
      )}
    </dialog>
  );
}
