'use client';

import type Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  createScrollMachineState,
  LENIS_LERP,
  reduceScrollState,
  SETTLE_DEBOUNCE_MS,
  WHEEL_MULTIPLIER,
  type ScrollCueDetail,
  type ScrollEvent,
  type ScrollStops,
} from '@/lib/scrollStateMachine';
import { useReducedMotion } from '@/lib/useReducedMotion';

const LenisContext = createContext<Lenis | null>(null);

/** Access the live Lenis instance (null under reduced motion — native scroll). */
export function useLenisInstance() {
  return useContext(LenisContext);
}

const easeCubicOut = (t: number) => 1 - (1 - t) ** 3;
const easeQuartOut = (t: number) => 1 - (1 - t) ** 4;
const easeCinemaInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function emitScrollCue(detail: ScrollCueDetail) {
  window.dispatchEvent(new CustomEvent('dk:scroll-cue', { detail }));
}

function normalizeWheelDelta(e: WheelEvent): number {
  if (e.deltaMode === 1) return e.deltaY * 32;
  if (e.deltaMode === 2) return e.deltaY * window.innerHeight;
  return e.deltaY;
}

function getSectionStops(): ScrollStops {
  const preludeEl = document.querySelector<HTMLElement>('#prelude');
  const hero = document.querySelector<HTMLElement>('[data-title-card]');
  const archive = document.querySelector<HTMLElement>('#section-carousel');
  const heroTop = hero
    ? Math.round(hero.getBoundingClientRect().top + window.scrollY)
    : window.innerHeight;
  const rawHeroSettled = hero?.dataset.heroSettled ? Number(hero.dataset.heroSettled) : NaN;
  const heroSettled =
    Number.isFinite(rawHeroSettled) && rawHeroSettled >= heroTop
      ? Math.round(rawHeroSettled)
      : heroTop;

  let preludeStops: number[] = [0];
  if (preludeEl?.dataset.preludeStops) {
    try {
      const parsed = JSON.parse(preludeEl.dataset.preludeStops) as unknown;
      if (Array.isArray(parsed) && parsed.every((n) => typeof n === 'number' && Number.isFinite(n))) {
        preludeStops = parsed as number[];
      }
    } catch {
      preludeStops = [0];
    }
  }

  const rawPinStart = archive?.dataset.archiveStart ? Number(archive.dataset.archiveStart) : NaN;
  const archiveTop =
    Number.isFinite(rawPinStart) && rawPinStart > heroSettled
      ? Math.round(rawPinStart)
      : archive
        ? Math.round(archive.getBoundingClientRect().top + window.scrollY)
        : heroSettled + window.innerHeight;

  const carouselStops = [
    ...preludeStops,
    ...(heroSettled > heroTop + 40 ? [heroTop] : []),
    heroSettled,
  ].filter((v, i, arr) => i === 0 || v > arr[i - 1] + 24);

  return { prelude: 0, heroTop, hero: heroSettled, archive: archiveTop, carouselStops };
}

function isScrollBlocked(target: EventTarget | null): boolean {
  const root = document.documentElement;
  if (root.classList.contains('intro-pending') || root.classList.contains('projector-hold')) {
    return true;
  }
  return target instanceof Element && Boolean(target.closest('dialog[open]'));
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    // Only run Lenis on fine-pointer desktop devices when motion is enabled.
    // Phones and touch devices use native OS momentum scrolling directly.
    if (reduced || !window.matchMedia('(pointer: fine)').matches) return;

    let cancelled = false;
    let teardown: (() => void) | undefined;

    void import('lenis').then(({ default: LenisCtor }) => {
      if (cancelled) return;

      const instance = new LenisCtor({
        lerp: LENIS_LERP,
        wheelMultiplier: WHEEL_MULTIPLIER,
        touchMultiplier: 1,
      });

      const raf = (time: number) => instance.raf(time * 1000);
      const ctx = gsap.context(() => {
        gsap.registerPlugin(ScrollTrigger);
        instance.on('scroll', ScrollTrigger.update);
        gsap.ticker.add(raf);
        gsap.ticker.lagSmoothing(0);
      });

    // Cache section stops so onScroll never forces a per-frame layout reflow
    // (getBoundingClientRect + JSON.parse) at 60-120fps.
    let cachedStops = getSectionStops();
    let machineState = createScrollMachineState();
    let settleTimer: number | null = null;
    let cueIdleTimer: number | null = null;

    const clearSettle = () => {
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
        settleTimer = null;
      }
    };

    const clearCueIdle = () => {
      if (cueIdleTimer !== null) {
        window.clearTimeout(cueIdleTimer);
        cueIdleTimer = null;
      }
    };

    const scheduleCueIdle = (ms: number) => {
      clearCueIdle();
      cueIdleTimer = window.setTimeout(() => {
        cueIdleTimer = null;
        dispatch({ type: 'CUE_IDLE_TIMEOUT' });
      }, ms);
    };

    const scheduleSectionSettle = () => {
      clearSettle();
      settleTimer = window.setTimeout(() => {
        settleTimer = null;
        if (isScrollBlocked(null)) return;
        dispatch({
          type: 'SETTLE_FIRED',
          now: performance.now(),
          y: instance.scroll,
          velocity: instance.velocity,
          stops: cachedStops,
        });
      }, SETTLE_DEBOUNCE_MS);
    };

    const dispatch = (event: ScrollEvent, wheelEvent?: WheelEvent) => {
      const next = reduceScrollState(machineState, event);
      machineState = next.state;
      for (const effect of next.effects) {
        switch (effect.type) {
          case 'absorb':
            wheelEvent?.preventDefault();
            wheelEvent?.stopImmediatePropagation();
            break;
          case 'clearSettle':
            clearSettle();
            break;
          case 'scheduleSettle':
            scheduleSectionSettle();
            break;
          case 'clearCueIdle':
            clearCueIdle();
            break;
          case 'scheduleCueIdle':
            scheduleCueIdle(effect.ms);
            break;
          case 'emitCue':
            emitScrollCue(effect.detail);
            break;
          case 'catchSnap':
            instance.scrollTo(effect.target, {
              duration: effect.duration,
              easing: easeCubicOut,
            });
            break;
          case 'snapTo':
            instance.scrollTo(effect.target, {
              duration: effect.duration,
              easing: effect.easing === 'cinemaInOut' ? easeCinemaInOut : easeQuartOut,
            });
            break;
        }
      }
    };

    const refreshStops = () => {
      cachedStops = getSectionStops();
      dispatch({
        type: 'STOP_REFRESH',
        now: performance.now(),
        y: instance.scroll,
        stops: cachedStops,
      });
    };
    ScrollTrigger.addEventListener('refresh', refreshStops);
    window.addEventListener('resize', refreshStops, { passive: true });
    window.addEventListener('dk:category-change', refreshStops);

    const onScroll = () => {
      dispatch({
        type: 'SCROLL_UPDATE',
        now: performance.now(),
        y: instance.scroll,
        stops: cachedStops,
      });
    };
    instance.on('scroll', onScroll);

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || isScrollBlocked(e.target)) return;
      const dy = normalizeWheelDelta(e);
      if (Math.abs(dy) < 0.5) return;

      dispatch(
        {
          type: 'WHEEL_INPUT',
          dy,
          now: performance.now(),
          y: instance.scroll,
          targetScroll: instance.targetScroll,
          stops: cachedStops,
        },
        e,
      );
    };

    let touchStartY = 0;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartY = e.touches[0].clientY;
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (isScrollBlocked(e.target) || !e.changedTouches.length) return;
      const dy = touchStartY - e.changedTouches[0].clientY;
      if (Math.abs(dy) < 16) return;
      dispatch({
        type: 'TOUCH_END',
        dir: dy > 0 ? 1 : -1,
        now: performance.now(),
        y: instance.scroll,
        stops: cachedStops,
      });
    };

    window.addEventListener('wheel', onWheel, { passive: false, capture: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

      // publish async so children re-render with the instance in hand
      const id = setTimeout(() => setLenis(instance), 0);

      teardown = () => {
        clearSettle();
        clearCueIdle();
        emitScrollCue({ state: 'idle', progress: 0, step: 0, total: 4 });
        ScrollTrigger.removeEventListener('refresh', refreshStops);
        window.removeEventListener('resize', refreshStops);
        window.removeEventListener('dk:category-change', refreshStops);
        window.removeEventListener('wheel', onWheel, { capture: true });
        window.removeEventListener('touchstart', onTouchStart);
        window.removeEventListener('touchend', onTouchEnd);
        clearTimeout(id);
        gsap.ticker.remove(raf);
        ctx.revert();
        instance.destroy();
        setLenis(null);
      };
    });

    return () => {
      cancelled = true;
      teardown?.();
    };
  }, [reduced]);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}
