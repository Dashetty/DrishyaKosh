'use client';

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Category, Video } from '@/types';
import { thumbnailUrl } from '@/types';
import { categories as defaultCategories } from '@/data/videos';
import { resolveCategorySpine } from '@/lib/reelTokens';
import {
  INITIAL_TICKET_MODAL_STATE,
  INITIAL_TRACK_DRAG_STATE,
  clampTrackOffset,
  computeTrackSnapDelta,
  reduceFilterTransition,
  reduceTicketModalState,
  reduceTrackDragState,
  type ClosingTicketSnapshot,
  type FilterTransitionState,
  type TrackDragState,
} from '@/lib/reelStateMachines';
import { useLenisInstance } from '@/lib/smooth-scroll';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { TicketFrame, useThumbFallback } from './TicketFrame';
import './reelIndex.css';

/**
 * ReelIndex — the Archive as an uncut sheet of ticket stubs.
 *
 * The section pins while the list scrubs upward inside a clipped viewport.
 * The header never moves during the pin. Blur, opacity and a small y offset
 * are written to each row's content from the pin's single onUpdate, and the
 * coloured spine stays outside that content so it never blurs.
 *
 * The Reel Mark lives in this header, one instance in flow.
 */

const FADE_ZONE = 0.26;
const MAX_BLUR = 2.4;
const MIN_OPACITY = 0.5;
const MAX_OFFSET_Y = 8;
const MAX_SCALE_DROP = 0.03;
const FADE_EXPONENT = 1.75;

type CachedRow = {
  el: HTMLElement;
  top: number;
  height: number;
  setBlur: (value: number) => void;
  setOpacity: (value: number) => void;
  setY: (value: number) => void;
  setScale: (value: number) => void;
  last: number;
  active: boolean;
};

const ReelRow = memo(function ReelRow({
  video,
  index,
  category,
  categoryIndex,
  onOpen,
  onFocus,
}: {
  video: Video;
  index: number;
  category: Category;
  categoryIndex: number;
  onOpen: (index: number) => void;
  onFocus: (index: number) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const spine = resolveCategorySpine(video.category, categoryIndex);

  // The preview is invisible until the row is hovered or focused, so loading
  // stills for every row on page load was pure waste. On hover/focus intent,
  // warm both the hover peek AND the full modal ticket still so clicking opens
  // the Ticket with zero image-decode stutter.
  const armPreview = useCallback(() => {
    setPreview((current) => current ?? video.thumbUrl ?? thumbnailUrl(video.youtubeId, 'mq'));
    if (typeof window !== 'undefined') {
      const fullSrc = video.thumbUrl ?? thumbnailUrl(video.youtubeId, 'maxres');
      const preloader = new window.Image();
      preloader.decoding = 'async';
      preloader.src = fullSrc;
    }
  }, [video.thumbUrl, video.youtubeId]);

  return (
    <li data-ri-item="">
      <button
        type="button"
        data-ri-row=""
        onClick={() => onOpen(index)}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') armPreview();
        }}
        onFocus={(e) => {
          armPreview();
          if (e.currentTarget.matches(':focus-visible')) onFocus(index);
        }}
        style={
          {
            '--ri-accent': spine.cssVar,
            '--ri-index': index,
          } as CSSProperties
        }
        className="ri-row group hover:bg-bone/[0.045] focus-visible:bg-bone/[0.045] active:bg-bone/[0.08]"
      >
        <span className="sr-only">Open ticket for </span>
        <span
          aria-hidden
          data-ri-bar=""
          className={`ri-bar w-[18px] shrink-0 origin-left transition-transform duration-[240ms] ease-[var(--ease-out)] group-hover:scale-x-[1.333] group-focus-visible:scale-x-[1.333] motion-reduce:transition-none motion-reduce:group-hover:scale-x-100 motion-reduce:group-focus-visible:scale-x-100 ${spine.chip}`}
        />

        <span data-ri-content="" className="ri-content">
          <span className="ri-num">{video.catalogNumber}</span>

          <span className="ri-title-group">
            <span
              className="ri-nudge font-display transition-transform duration-[240ms] ease-[var(--ease-out)] group-hover:translate-x-[3px] group-focus-visible:translate-x-[3px] motion-reduce:group-hover:translate-x-0 motion-reduce:group-focus-visible:translate-x-0"
              title={video.title}
            >
              {video.title}
            </span>
            <span className="ri-creator">{video.creator}</span>
          </span>

          <span className="ri-note" title={video.curatorNote}>
            {video.curatorNote}
          </span>

          <span className="ri-trail flex items-center justify-end gap-[clamp(0.6rem,1vw,1rem)]">
            <span className="ri-preview block aspect-video w-[clamp(6rem,8vw,9rem)] shrink-0 opacity-0 transition-opacity duration-[240ms] ease-[var(--ease-out)] group-hover:opacity-100 group-focus-visible:opacity-100">
              {preview && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={preview}
                  width={320}
                  height={180}
                  alt=""
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              )}
            </span>
            <span className="ri-tag">
              {category.number} {category.title.toUpperCase()}
            </span>
            <span
              aria-hidden
              className="ri-arrow font-meta text-[1rem] leading-none text-smoke transition-[color,transform] duration-[240ms] ease-[var(--ease-out)] group-hover:-translate-y-[2px] group-hover:translate-x-[2px] group-hover:text-bone motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0"
            >
              ↗
            </span>
          </span>
        </span>
      </button>
    </li>
  );
});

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

function TicketDialog({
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

export function ReelIndex({
  categories = defaultCategories,
  videos,
  allVideos,
  category,
  onPickCategory,
}: {
  categories?: Category[];
  videos: Video[];
  allVideos?: Video[];
  category: Category | null;
  onPickCategory: (category: Category | null) => void;
}) {
  const sourceVideos = allVideos ?? videos;
  const categoryBySlug = useMemo(() => new Map(categories.map((c) => [c.slug, c])), [categories]);
  const categoryIndexBySlug = useMemo(
    () => new Map(categories.map((c, idx) => [c.slug, idx])),
    [categories],
  );
  const countBySlug = useMemo(() => {
    const counts = new Map<Category['slug'], number>();
    for (const v of sourceVideos) {
      counts.set(v.category, (counts.get(v.category) ?? 0) + 1);
    }
    return counts;
  }, [sourceVideos]);
  const categoryTabs = useMemo<
    Array<{ slug: Category['slug']; label: string; count: string; accent: string }>
  >(
    () =>
      categories.map((c, idx) => ({
        slug: c.slug,
        label: c.title.toUpperCase(),
        count: String(countBySlug.get(c.slug) ?? 0).padStart(2, '0'),
        accent: resolveCategorySpine(c.slug, idx).cssVar,
      })),
    [categories, countBySlug],
  );
  const totalCountLabel = String(sourceVideos.length).padStart(2, '0');
  const shownCountLabel = String(videos.length).padStart(2, '0');
  const fallbackCategory = categories[0] ?? defaultCategories[0];
  const sectionRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const railViewportRef = useRef<HTMLDivElement>(null);
  const railGroupRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<ReturnType<typeof ScrollTrigger.create> | null>(null);
  const rowCacheRef = useRef<CachedRow[]>([]);
  const lenisRef = useRef<ReturnType<typeof useLenisInstance>>(null);
  const reducedRef = useRef(false);
  const filterKeyRef = useRef<string | null>(null);
  const firstFilterRunRef = useRef(true);
  const filterPhaseRef = useRef<FilterTransitionState>('idle');
  const exitTweenRef = useRef<gsap.core.Tween | null>(null);
  const lastSurpriseRef = useRef(-1);
  const cachedDistanceRef = useRef(0);
  const cachedViewportHRef = useRef(0);

  const lenis = useLenisInstance();
  const reduced = useReducedMotion();

  const [modalState, dispatchModal] = useReducer(
    reduceTicketModalState<Video>,
    INITIAL_TICKET_MODAL_STATE,
  );
  const [railOverflows, setRailOverflows] = useState(false);

  const activeSlug = category?.slug ?? null;
  const filterKey = activeSlug ?? 'all';
  const activeOpen =
    modalState.status === 'open' && modalState.slug === activeSlug ? modalState : null;
  const ticketIndex = activeOpen ? activeOpen.index : -1;
  const ticketStepDelta = activeOpen ? activeOpen.stepDelta : 0;
  const ticketSeq = activeOpen ? activeOpen.seq : 0;
  const closingTicket = modalState.status === 'closing' ? modalState.ticket : null;

  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  useEffect(() => {
    const viewport = railViewportRef.current;
    const group = railGroupRef.current;
    if (!viewport || !group) return;

    const measure = () => {
      const next = group.scrollWidth > viewport.clientWidth + 2;
      setRailOverflows((prev) => (prev === next ? prev : next));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(group);
    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) measure();
    });

    return () => {
      alive = false;
      observer.disconnect();
    };
  }, [categoryTabs]);

  useEffect(() => {
    const onPopState = () => {
      const nextSlug = new URLSearchParams(window.location.search).get('category');
      dispatchModal({ type: 'SYNC_CATEGORY', activeSlug: nextSlug });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    return () => {
      exitTweenRef.current?.kill();
      exitTweenRef.current = null;
      filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'RESET');
    };
  }, []);

  // One pin, one scrub, one row cache. All blur writes happen in onUpdate.
  useEffect(() => {
    const section = sectionRef.current;
    const header = headerRef.current;
    const viewport = viewportRef.current;
    const list = listRef.current;
    if (!section || !header || !viewport || !list) return;

    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    ScrollTrigger.getById('archive-pin')?.kill();

    let alive = true;
    const cache: CachedRow[] = [];
    let cachedDistance = 0;
    let cachedViewportH = 0;
    let measuredInInit = false;

    const measure = () => {
      // Batch all DOM reads before any DOM writes (P2(b), P3b)
      const headerH = header.offsetHeight;
      const listH = list.offsetHeight;
      const viewportH = viewport.clientHeight;
      const rowNodes = list.querySelectorAll<HTMLElement>('[data-ri-row]');
      const rowReads: Array<{
        el: HTMLElement;
        content: HTMLElement;
        top: number;
        height: number;
      }> = [];
      rowNodes.forEach((el) => {
        const content = el.querySelector<HTMLElement>('[data-ri-content]');
        if (!content) return;
        rowReads.push({
          el,
          content,
          top: el.offsetTop,
          height: el.offsetHeight,
        });
      });

      cachedViewportH = viewportH;
      cachedDistance = Math.max(0, listH - viewportH);
      cachedViewportHRef.current = viewportH;
      cachedDistanceRef.current = cachedDistance;

      cache.length = 0;
      rowCacheRef.current = cache;
      for (const r of rowReads) {
        cache.push({
          el: r.el,
          top: r.top,
          height: r.height,
          setBlur: gsap.quickSetter(r.content, '--ri-blur', 'px') as (v: number) => void,
          setOpacity: gsap.quickSetter(r.content, '--ri-opacity') as (v: number) => void,
          setY: gsap.quickSetter(r.content, '--ri-y', 'px') as (v: number) => void,
          setScale: gsap.quickSetter(r.content, '--ri-scale') as (v: number) => void,
          last: -1,
          active: false,
        });
      }

      section.style.setProperty('--header-h', `${headerH}px`);
    };

    const setSharp = (row: CachedRow) => {
      if (row.last === 0 && !row.active) return;
      row.last = 0;
      row.setBlur(0);
      row.setOpacity(1);
      row.setY(0);
      row.setScale(1);
      if (row.active) {
        row.el.classList.remove('is-revealing');
        row.active = false;
      }
    };

    const updateRows = (progress: number) => {
      if (reducedRef.current) return;
      const zone = cachedViewportH * FADE_ZONE;
      if (zone <= 0) return;
      const zoneStart = cachedViewportH - zone;
      const clampedScroll = progress <= 0 ? 0 : progress >= 1 ? 1 : progress;
      const currentY = clampedScroll * -cachedDistance;

      for (const row of cache) {
        const rowTop = row.top + currentY;
        const rowBottom = rowTop + row.height;
        const centre = rowTop + row.height / 2;
        if (rowBottom <= 0 || rowTop >= cachedViewportH) {
          setSharp(row);
          continue;
        }

        const raw = (centre - zoneStart) / zone;
        const qp = raw <= 0 ? 0 : raw >= 1 ? 1 : Math.round(raw * 500) / 500;
        if (qp === row.last) continue;
        if (qp === 0) {
          setSharp(row);
          continue;
        }
        row.last = qp;

        const eased = Math.pow(qp, FADE_EXPONENT);
        row.setBlur(MAX_BLUR * eased);
        row.setOpacity(1 - (1 - MIN_OPACITY) * Math.pow(qp, 1.5));
        row.setY(MAX_OFFSET_Y * eased);
        row.setScale(1 - MAX_SCALE_DROP * eased);

        if (!row.active) {
          row.el.classList.add('is-revealing');
          row.active = true;
        }
      }
    };

    measure();

    const tween = gsap.to(list, {
      y: () => -cachedDistance,
      ease: 'none',
      scrollTrigger: {
        id: 'archive-pin',
        trigger: section,
        start: 'top top',
        end: () => `+=${Math.max(1, cachedDistance)}`,
        pin: true,
        scrub: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        refreshPriority: 10,
        onRefreshInit: () => {
          measuredInInit = true;
          measure();
        },
        onRefresh: (self) => {
          if (!measuredInInit) {
            measure();
          }
          measuredInInit = false;
          section.dataset.archiveStart = String(self.start);
          section.dataset.archiveEnd = String(self.end);
          updateRows(self.progress);
        },
        onUpdate: (self) => updateRows(self.progress),
      },
    });

    triggerRef.current = tween.scrollTrigger ?? null;

    document.fonts?.ready.then(() => {
      if (alive) ScrollTrigger.refresh();
    });

    return () => {
      alive = false;
      tween.scrollTrigger?.kill();
      tween.kill();
      gsap.set(list, { clearProps: 'transform' });
      cache.forEach((row) => row.el.classList.remove('is-revealing'));
      cache.length = 0;
      triggerRef.current = null;
    };
  }, [reduced]);

  // Filter swaps animate the outgoing rows, then the page filter changes the
  // list. This effect animates the new rows in and resets the pin to its top.
  useEffect(() => {
    if (firstFilterRunRef.current) {
      firstFilterRunRef.current = false;
      filterKeyRef.current = filterKey;
      return;
    }
    if (filterKeyRef.current === filterKey) return;
    filterKeyRef.current = filterKey;

    filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'START_ENTER');
    const onEnterComplete = () => {
      filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'ENTER_DONE');
    };
    const ctx = gsap.context(() => {
      if (!reduced) {
        gsap.fromTo(
          '[data-ri-item]',
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.28,
            stagger: 0.038,
            ease: 'power3.out',
            clearProps: 'opacity,transform',
            overwrite: 'auto',
            onComplete: onEnterComplete,
          },
        );
      } else {
        gsap.fromTo(
          '[data-ri-item]',
          { opacity: 0 },
          {
            opacity: 1,
            duration: 0.14,
            ease: 'power2.out',
            clearProps: 'opacity',
            overwrite: 'auto',
            onComplete: onEnterComplete,
          },
        );
      }
    }, listRef);

    ScrollTrigger.refresh();
    const start = triggerRef.current?.start ?? 0;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(start, { immediate: true });
    } else {
      window.scrollTo(0, start);
    }

    return () => {
      exitTweenRef.current?.kill();
      exitTweenRef.current = null;
      filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'RESET');
      ctx.revert();
    };
  }, [filterKey, reduced]);

  const openTicket = useCallback(
    (index: number) => {
      dispatchModal({ type: 'OPEN', slug: activeSlug, index });
    },
    [activeSlug],
  );
  const stepTicket = useCallback(
    (nextIndex: number, delta: number) => {
      dispatchModal({ type: 'STEP', nextIndex, delta, total: videos.length });
    },
    [videos.length],
  );
  const closeTicket = useCallback(() => {
    dispatchModal({ type: 'REQUEST_CLOSE', videos, activeSlug });
  }, [videos, activeSlug]);
  const finishCloseTicket = useCallback(() => {
    dispatchModal({ type: 'CLOSE_COMPLETE' });
  }, []);

  useEffect(() => {
    const onSurprise = () => {
      if (!videos.length) return;
      let nextIndex = Math.floor(Math.random() * videos.length);
      if (videos.length > 1 && nextIndex === lastSurpriseRef.current) {
        nextIndex = (nextIndex + 1) % videos.length;
      }
      lastSurpriseRef.current = nextIndex;
      dispatchModal({ type: 'SURPRISE', slug: activeSlug, index: nextIndex });
    };
    window.addEventListener('dk:surprise-ticket', onSurprise);
    return () => window.removeEventListener('dk:surprise-ticket', onSurprise);
  }, [activeSlug, videos.length]);

  const pick = (next: Category | null) => {
    const nextKey = next?.slug ?? 'all';
    if (nextKey === filterKeyRef.current) {
      if (filterPhaseRef.current === 'exiting' || exitTweenRef.current) {
        exitTweenRef.current?.kill();
        exitTweenRef.current = null;
        filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'CANCEL_EXIT');
        const items = listRef.current?.querySelectorAll('[data-ri-item]');
        if (items?.length) {
          exitTweenRef.current = gsap.to(items, {
            opacity: 1,
            y: 0,
            duration: 0.16,
            ease: 'power3.out',
            clearProps: 'opacity,transform',
            overwrite: 'auto',
            onComplete: () => {
              exitTweenRef.current = null;
              filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'ENTER_DONE');
            },
          });
        } else {
          filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'ENTER_DONE');
        }
      }
      return;
    }
    exitTweenRef.current?.kill();
    exitTweenRef.current = null;
    const nextSlug = next?.slug ?? null;
    const items = listRef.current?.querySelectorAll('[data-ri-item]');
    if (!reducedRef.current && items?.length) {
      filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'START_EXIT');
      exitTweenRef.current = gsap.to(items, {
        opacity: 0,
        y: -12,
        duration: 0.16,
        stagger: { amount: 0.08, from: 'start' },
        ease: 'power3.out',
        overwrite: 'auto',
        onComplete: () => {
          exitTweenRef.current = null;
          filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'EXIT_DONE');
          dispatchModal({ type: 'SYNC_CATEGORY', activeSlug: nextSlug });
          onPickCategory(next);
        },
      });
    } else {
      filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'RESET');
      dispatchModal({ type: 'SYNC_CATEGORY', activeSlug: nextSlug });
      onPickCategory(next);
    }
  };

  const focusRow = useCallback((index: number) => {
    const trigger = triggerRef.current;
    const viewport = viewportRef.current;
    const row = rowCacheRef.current[index];
    if (!trigger || !viewport || !row) return;

    const progress = trigger.progress || 0;
    const currentY = progress * -cachedDistanceRef.current;
    const top = row.top + currentY;
    const bottom = top + row.height;
    const limit = cachedViewportHRef.current || viewport.clientHeight;
    if (top >= 0 && bottom <= limit) return;

    const delta = top < 0 ? top - 24 : bottom - limit + 24;
    const target = Math.max(trigger.start, Math.min(trigger.end, trigger.scroll() + delta));

    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { duration: 0.45 });
    } else {
      window.scrollTo({ top: target, behavior: 'auto' });
    }
  }, []);

  return (
    <section
      ref={sectionRef}
      id="section-carousel"
      tabIndex={-1}
      aria-label={category ? `${category.title} — the Archive` : 'The Archive'}
      className="ri-root"
    >
      <header ref={headerRef} className="ri-header">
        <div className="ri-header-main">
          <h2 className="ri-title">The Archive</h2>
          <span className="reel-mark ri-mark" aria-hidden="true" />
          <span className="ri-header-count">
            SHOWING {shownCountLabel} {videos.length === 1 ? 'REEL' : 'REELS'}
          </span>
        </div>

        <nav className="ri-filter-rail" aria-label="Filter by Category">
          <button
            type="button"
            aria-pressed={activeSlug === null}
            onClick={() => pick(null)}
            className="ri-tab ri-tab--all"
            style={{ '--tab-accent': 'var(--color-bone)' } as CSSProperties}
          >
            <span>ALL</span>
            <span className="ri-tab-count">{totalCountLabel}</span>
            <span aria-hidden className="ri-tab-line" />
          </button>

          <span aria-hidden className="ri-rail-divider" />

          <div
            ref={railViewportRef}
            className="ri-rail-viewport"
            data-overflow={railOverflows ? 'true' : 'false'}
          >
            {railOverflows && (
              <>
                <span aria-hidden className="ri-rail-edge ri-rail-edge--left" />
                <span aria-hidden className="ri-rail-edge ri-rail-edge--right" />
              </>
            )}
            <div className="ri-rail-track">
              <div ref={railGroupRef} className="ri-rail-group">
                {categoryTabs.map((tab) => {
                  const isActive = activeSlug === tab.slug;
                  return (
                    <button
                      key={tab.slug}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => pick(categoryBySlug.get(tab.slug) ?? null)}
                      className="ri-tab"
                      style={{ '--tab-accent': tab.accent } as CSSProperties}
                    >
                      <span>{tab.label}</span>
                      <span className="ri-tab-count">{tab.count}</span>
                      <span aria-hidden className="ri-tab-line" />
                    </button>
                  );
                })}
              </div>
              {railOverflows && (
                <div className="ri-rail-group" aria-hidden="true">
                  {categoryTabs.map((tab) => {
                    const isActive = activeSlug === tab.slug;
                    return (
                      <button
                        key={`${tab.slug}-clone`}
                        type="button"
                        tabIndex={-1}
                        aria-pressed={isActive}
                        onClick={() => pick(categoryBySlug.get(tab.slug) ?? null)}
                        className="ri-tab"
                        style={{ '--tab-accent': tab.accent } as CSSProperties}
                      >
                        <span>{tab.label}</span>
                        <span className="ri-tab-count">{tab.count}</span>
                        <span aria-hidden className="ri-tab-line" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </nav>
      </header>

      <div ref={viewportRef} className="ri-viewport">
        {videos.length ? (
          <div ref={listRef} className="ri-list">
            <ol className="ri-rows">
              {videos.map((video, index) => (
                <ReelRow
                  key={video.id}
                  video={video}
                  index={index}
                  category={categoryBySlug.get(video.category) ?? fallbackCategory}
                  categoryIndex={categoryIndexBySlug.get(video.category) ?? 0}
                  onOpen={openTicket}
                  onFocus={focusRow}
                />
              ))}
            </ol>
            <p className="ri-hint">
              End of archive · {videos.length} {videos.length === 1 ? 'reel' : 'reels'}
            </p>
          </div>
        ) : (
          <div ref={listRef} className="ri-list">
            <p className="ri-empty">No reels in this category.</p>
          </div>
        )}
      </div>

      <TicketDialog
        videos={videos}
        categoriesBySlug={categoryBySlug}
        categoryIndexBySlug={categoryIndexBySlug}
        fallbackCategory={fallbackCategory}
        index={ticketIndex}
        stepDelta={ticketStepDelta}
        seq={ticketSeq}
        closing={closingTicket}
        reduced={reduced}
        onStep={stepTicket}
        onClose={closeTicket}
        onExitDone={finishCloseTicket}
      />
    </section>
  );
}
