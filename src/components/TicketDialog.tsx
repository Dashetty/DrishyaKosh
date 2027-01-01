'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import gsap from 'gsap';
import type { Category, Video } from '@/types';
import { CloseTicketIcon, ReelNavArrowIcon } from '@/components/Icons';
import {
  INITIAL_TRACK_DRAG_STATE,
  clampTrackOffset,
  computeTrackSnapDelta,
  reduceTrackDragState,
  type ClosingTicketSnapshot,
  type TrackDragState,
} from '@/lib/reelStateMachines';
import { useLenisInstance } from '@/lib/smooth-scroll';
import { TicketFrame } from './TicketFrame';

const TRACK_OFFSETS = [-2, -1, 0, 1, 2] as const;
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

function RollingCounter({
  value,
  total,
  reduced,
}: {
  value: number;
  total: number;
  reduced: boolean;
}) {
  const padded = String(value).padStart(2, '0');
  return (
    <span
      className="ri-nav-count"
      data-count={padded}
      aria-live="polite"
      aria-label={`Reel ${value} of ${total}`}
    >
      <span className="sr-only">{padded}</span>
      {Array.from(padded).map((ch, colIdx) => {
        const digit = Number(ch);
        return (
          <span key={colIdx} className="ri-digit-col" aria-hidden="true">
            <span
              className="ri-digit-track"
              style={{
                transform: `translate3d(0, -${digit * 10}%, 0)`,
                transitionDuration: reduced ? '0ms' : undefined,
              }}
            >
              {DIGITS.map((d) => (
                <span key={d} className="ri-digit-cell">
                  {d}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** Smoothstep curve (0 -> 1) for zero-inflection optical depth & focus lock. */
function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

type RenderedTicket = ClosingTicketSnapshot<Video>;

function tickHaptic() {
  try {
    navigator.vibrate?.(8);
  } catch {
    /* ignore unsupported haptic API */
  }
}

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
  const layoutRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<Map<number, HTMLElement>>(new Map());
  const trackXRef = useRef(0);
  const strideRef = useRef(0);
  const dragResidualRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const suppressClickTimerRef = useRef<number | null>(null);
  const dragPointerTargetRef = useRef<HTMLElement | null>(null);
  const dragStateRef = useRef<TrackDragState>(INITIAL_TRACK_DRAG_STATE);
  const verticalDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
    active: boolean;
  } | null>(null);
  const dismissTweenRef = useRef<gsap.core.Tween | null>(null);
  const onCloseRef = useRef(onClose);
  const snapTweenRef = useRef<gsap.core.Tween | null>(null);
  const pendingStepRef = useRef<{ targetIdx: number } | null>(null);
  const activeIndexRef = useRef(index);
  const expectedSeqRef = useRef(seq);
  const stepRef = useRef<(delta: number, isDragRelease?: boolean) => void>(() => {});

  const cleanupDrag = useCallback((clearLayout = false) => {
    snapTweenRef.current?.kill();
    snapTweenRef.current = null;
    dismissTweenRef.current?.kill();
    dismissTweenRef.current = null;
    verticalDragRef.current = null;
    pendingStepRef.current = null;
    if (clearLayout) {
      if (layoutRef.current) {
        gsap.set(layoutRef.current, { clearProps: 'transform,opacity' });
      }
      if (dialogRef.current) {
        dialogRef.current.style.removeProperty('--dismiss-fade');
      }
    }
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
      if (reduced) {
        gsap.set(track, { x: 0, force3D: true });
        for (const offset of TRACK_OFFSETS) {
          const el = slotRefs.current.get(offset);
          if (!el) continue;
          el.style.transform = '';
          el.style.opacity = offset === 0 ? '1' : '0.62';
        }
        return;
      }

      const stride = strideRef.current || measureStride();
      if (stride <= 0) return;

      gsap.set(track, { x: trackX, force3D: true });

      for (const offset of TRACK_OFFSETS) {
        const el = slotRefs.current.get(offset);
        if (!el) continue;
        const pos = offset * stride + trackX;
        const signed = Math.max(-1.4, Math.min(1.4, pos / stride));
        const raw = Math.abs(signed);
        const factor = smoothstep(raw / 0.96);

        if (offset === 0 && raw < 0.005 && !isMoving) {
          el.style.transform = '';
          el.style.opacity = '1';
          continue;
        }

        if (!isDesktop) {
          // Mobile physical paper-deck glide: gentle tilt, soft depth scale & edge peek.
          const scale = 1 - 0.08 * factor;
          const rotateZ = -signed * 3.2 * factor;
          const translateY = 8 * factor;
          const opacity = 1 - 0.46 * factor;
          el.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0) rotate(${rotateZ.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
          el.style.opacity = opacity.toFixed(3);
          continue;
        }

        // Projector Gate Focus: pure GPU 3D perspective angle + smoothstep depth & opacity lock.
        const scale = 1 - 0.13 * factor;
        const rotateY = -Math.sign(signed) * 14 * factor;
        const translateZ = -84 * factor;
        const opacity = 1 - 0.52 * factor;
        el.style.transform = `perspective(1400px) translate3d(0, 0, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        el.style.opacity = opacity.toFixed(3);
      }
    },
    [measureStride, reduced],
  );

  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const closeWithHistory = useCallback(() => {
    onCloseRef.current();
    const st = window.history.state as { dkTicket?: boolean } | null;
    if (st?.dkTicket) {
      window.history.back();
    }
  }, []);

  // Push a lightweight history entry when a Ticket opens so Android's back
  // gesture closes the ticket instead of leaving the site. Safe under Strict Mode:
  // reuses an existing dkTicket entry instead of calling history.back() in cleanup.
  useEffect(() => {
    if (!open) return;
    const st = window.history.state as { dkTicket?: boolean } | null;
    if (!st?.dkTicket) {
      try {
        window.history.pushState({ ...window.history.state, dkTicket: true }, '');
      } catch {
        /* ignore restricted history environments */
      }
    }

    const onPopState = () => {
      const nextSt = window.history.state as { dkTicket?: boolean } | null;
      if (!nextSt?.dkTicket) {
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [open]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg || !open) return;
    const returnFocus = document.activeElement as HTMLElement | null;
    dlg.style.removeProperty('--dismiss-fade');
    if (layoutRef.current) {
      gsap.set(layoutRef.current, { clearProps: 'transform,opacity' });
    }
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
    const timer = window.setTimeout(onExitDone, reduced ? 180 : 340);
    return () => window.clearTimeout(timer);
  }, [open, closing, onExitDone, reduced]);

  const step = useCallback(
    (delta: number, isDragRelease = false) => {
      if (!open || !videos.length) return;
      tickHaptic();
      const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;

      // Reduced motion or single-video list: step immediately without horizontal glide.
      if (reduced || videos.length <= 1) {
        const nextIdx = (activeIndexRef.current + delta + videos.length) % videos.length;
        activeIndexRef.current = nextIdx;
        expectedSeqRef.current += 1;
        onStep(nextIdx, isDesktop ? delta : 0);
        return;
      }

      // If a glide is already in flight (e.g. rapid keyboard presses), commit immediately
      // so no input is ever dropped.
      if (pendingStepRef.current !== null) {
        const nextIdx =
          (pendingStepRef.current.targetIdx + delta + videos.length) % videos.length;
        snapTweenRef.current?.kill();
        snapTweenRef.current = null;
        pendingStepRef.current = null;
        trackXRef.current = 0;
        activeIndexRef.current = nextIdx;
        expectedSeqRef.current += 1;
        onStep(nextIdx, 0);
        return;
      }

      const stride = strideRef.current || measureStride();
      if (stride <= 0) {
        const nextIdx = (activeIndexRef.current + delta + videos.length) % videos.length;
        activeIndexRef.current = nextIdx;
        expectedSeqRef.current += 1;
        onStep(nextIdx, delta);
        return;
      }

      // Slide the existing tickets FIRST while keeping their exact DOM/shapes intact,
      // then commit the new index silently once the incoming ticket arrives at center.
      const nextIdx = (activeIndexRef.current + delta + videos.length) % videos.length;
      const targetX = -delta * stride;
      const proxy = { x: trackXRef.current };
      pendingStepRef.current = { targetIdx: nextIdx };
      snapTweenRef.current?.kill();
      snapTweenRef.current = gsap.to(proxy, {
        x: targetX,
        duration: isDesktop ? (isDragRelease ? 0.34 : 0.44) : isDragRelease ? 0.28 : 0.34,
        ease: !isDesktop || isDragRelease ? 'power3.out' : 'power3.inOut',
        onUpdate: () => {
          trackXRef.current = proxy.x;
          applyTrackVisuals(proxy.x, true);
        },
        onComplete: () => {
          snapTweenRef.current = null;
          pendingStepRef.current = null;
          trackXRef.current = 0;
          activeIndexRef.current = nextIdx;
          expectedSeqRef.current += 1;
          onStep(nextIdx, 0);
        },
      });
    },
    [open, onStep, videos.length, reduced, measureStride, applyTrackVisuals],
  );

  useLayoutEffect(() => {
    if (seq === 0) {
      expectedSeqRef.current = 0;
      activeIndexRef.current = index;
    } else if (seq >= expectedSeqRef.current) {
      expectedSeqRef.current = seq;
      activeIndexRef.current = index;
    }
  }, [index, seq]);

  useLayoutEffect(() => {
    stepRef.current = step;
  }, [step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        dragResidualRef.current = null;
        stepRef.current(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        dragResidualRef.current = null;
        stepRef.current(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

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

    const keepInFlightGlide = pendingStepRef.current !== null && shownSeq > 0 && shownDelta === 0;
    if (!keepInFlightGlide) {
      snapTweenRef.current?.kill();
      snapTweenRef.current = null;
      pendingStepRef.current = null;
    }
    measureStride();

    if (keepInFlightGlide) {
      return;
    }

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
        duration: isDragRelease ? 0.34 : 0.44,
        ease: isDragRelease ? 'power3.out' : 'power3.inOut',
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
    if (!open || e.button !== 0 || reduced) {
      return;
    }
    const now = performance.now();
    if (window.innerWidth < 768) {
      dismissTweenRef.current?.kill();
      dismissTweenRef.current = null;
      verticalDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastY: e.clientY,
        lastTime: now,
        velocityY: 0,
        active: false,
      };
    } else {
      verticalDragRef.current = null;
    }
    if (videos.length <= 1) return;
    dragPointerTargetRef.current = e.currentTarget;
    dragStateRef.current = reduceTrackDragState(dragStateRef.current, {
      type: 'POINTER_DOWN',
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      offset: trackXRef.current,
      now,
    });
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const vDrag = verticalDragRef.current;
    if (vDrag && vDrag.pointerId === e.pointerId) {
      const dx = e.clientX - vDrag.startX;
      const dy = e.clientY - vDrag.startY;
      const now = performance.now();
      if (!vDrag.active && dragStateRef.current.kind !== 'dragging') {
        if (dy > 10 && dy > Math.abs(dx) * 1.25) {
          vDrag.active = true;
          suppressClickRef.current = true;
          dragStateRef.current = reduceTrackDragState(dragStateRef.current, { type: 'RESET' });
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      }
      if (vDrag.active) {
        const dt = Math.max(1, now - vDrag.lastTime);
        vDrag.velocityY = (e.clientY - vDrag.lastY) / dt;
        vDrag.lastY = e.clientY;
        vDrag.lastTime = now;
      const delta = dy < 0 ? Math.tanh(dy / 120) * 28 : dy;
        const clampedDy = Math.max(0, dy);
        const progress = Math.min(1, clampedDy / 260);
        if (layoutRef.current) {
          gsap.set(layoutRef.current, {
            y: delta,
            scale: 1 - progress * 0.05,
            opacity: 1 - progress * 0.35,
            force3D: true,
          });
        }
        dialogRef.current?.style.setProperty('--dismiss-fade', (1 - progress * 0.85).toFixed(3));
        return;
      }
    }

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
    verticalDragRef.current = null;

    if (prev.kind === 'armed') {
      suppressClickRef.current = true;
      snapTweenRef.current?.kill();
      snapTweenRef.current = null;
      pendingStepRef.current = null;
      e.currentTarget.dataset.dragging = 'true';
      e.currentTarget.setPointerCapture(e.pointerId);
    }

    const stride = strideRef.current || measureStride();
    const nextX = clampTrackOffset(next.startOffset, e.clientX - next.startX, stride);
    trackXRef.current = nextX;
    applyTrackVisuals(nextX, true);
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const vDrag = verticalDragRef.current;
    if (vDrag && vDrag.pointerId === e.pointerId) {
      verticalDragRef.current = null;
      if (vDrag.active) {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        const dy = Math.max(0, e.clientY - vDrag.startY);
        if (dy > 90 || vDrag.velocityY > 0.45) {
          tickHaptic();
          if (layoutRef.current) {
            const layoutEl = layoutRef.current;
            const startFade = Math.max(0, 1 - Math.min(1, dy / 260) * 0.85);
            const fadeProxy = { fade: startFade };
            const velocityBoost = Math.min(180, Math.max(0, vDrag.velocityY * 140));
            dismissTweenRef.current = gsap.to(layoutEl, {
              y: Math.max(dy + 140 + velocityBoost, 280),
              scale: 0.94,
              opacity: 0,
              duration: 0.22,
              ease: 'power3.out',
              onUpdate: () => {
                const p = dismissTweenRef.current?.progress() ?? 1;
                fadeProxy.fade = startFade * (1 - p);
                dialogRef.current?.style.setProperty('--dismiss-fade', fadeProxy.fade.toFixed(3));
              },
              onComplete: () => {
                dismissTweenRef.current = null;
                closeWithHistory();
              },
            });
          } else {
            closeWithHistory();
          }
        } else if (layoutRef.current) {
          const layoutEl = layoutRef.current;
          dismissTweenRef.current = gsap.to(layoutEl, {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.34,
            ease: 'power3.out',
            onComplete: () => {
              gsap.set(layoutEl, { clearProps: 'transform,opacity' });
              dialogRef.current?.style.removeProperty('--dismiss-fade');
              dismissTweenRef.current = null;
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
        return;
      }
    }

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
      dragResidualRef.current = null;
      step(delta, true);
    } else {
      const proxy = { x: trackXRef.current };
      snapTweenRef.current = gsap.to(proxy, {
        x: 0,
        duration: 0.46,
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
        closeWithHistory();
      }}
      onClick={(e) => {
        if (
          e.target === dialogRef.current ||
          (e.target instanceof HTMLElement && e.target.hasAttribute('data-dialog-backdrop'))
        ) {
          closeWithHistory();
        }
      }}
      onTransitionEnd={(e) => {
        if (
          e.target === dialogRef.current &&
          !open &&
          closing &&
          (reduced ? e.propertyName === 'opacity' : e.propertyName === 'translate')
        ) {
          onExitDone();
        }
      }}
      aria-label={shown ? `Ticket for ${shown.video.title}` : undefined}
      className="ri-dialog h-[100dvh] max-h-[100dvh] w-screen max-w-none overflow-hidden overscroll-contain border-0 bg-transparent text-bone md:h-[100svh] md:max-h-none md:w-screen md:max-w-none md:p-0"
    >
      {shown && (
        <div
          ref={layoutRef}
          className="ri-dialog-layout pointer-events-none flex h-full w-full flex-col items-center justify-center gap-3 md:gap-5"
        >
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
                      key="slot-0"
                      ref={(el) => {
                        if (el) slotRefs.current.set(0, el);
                        else slotRefs.current.delete(0);
                      }}
                      data-track-slot="0"
                      data-ticket-active=""
                      className="ri-track-slot ri-track-slot--center"
                    >
                      <div data-slot-card="" className="ri-center-card">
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
                    key={`slot-${offset}`}
                    ref={(el) => {
                      if (el) slotRefs.current.set(offset, el);
                      else slotRefs.current.delete(offset);
                    }}
                    data-track-slot={offset}
                    className="ri-track-slot ri-track-slot--side"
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
                        <span data-slot-card="" className="block w-full">
                          <TicketFrame
                            video={slotVideo}
                            category={slotCategory}
                            categoryIndex={slotCategoryIdx}
                            interactive={false}
                          />
                        </span>
                      </button>
                    ) : (
                      <div aria-hidden="true" className="ri-side-buffer">
                        <span data-slot-card="" className="block w-full">
                          <TicketFrame
                            video={slotVideo}
                            category={slotCategory}
                            categoryIndex={slotCategoryIdx}
                            interactive={false}
                          />
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="ri-dialog-controls pointer-events-auto flex shrink-0 items-center justify-center">
            <nav className="ri-dialog-nav" aria-label="Move through the Reels">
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
                <ReelNavArrowIcon dir="prev" />
              </button>
              <RollingCounter value={shown.index + 1} total={shown.total} reduced={reduced} />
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
                <ReelNavArrowIcon dir="next" />
              </button>
            </nav>
          </div>

          <div className="ri-dialog-topbar pointer-events-none flex items-center justify-end">
            <button
              type="button"
              onClick={closeWithHistory}
              aria-label="Close ticket"
              className="ri-dialog-close pointer-events-auto"
            >
              <CloseTicketIcon className="ri-dialog-close-x size-4" />
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
