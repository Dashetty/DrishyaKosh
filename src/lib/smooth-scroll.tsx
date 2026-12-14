'use client';

import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const LenisContext = createContext<Lenis | null>(null);

/** Access the live Lenis instance (null under reduced motion — native scroll). */
export function useLenisInstance() {
  return useContext(LenisContext);
}

// Tighter Lenis damping so wheel flicks settle crisply without ice-skating glide.
const LENIS_LERP = 0.145;
const WHEEL_MULTIPLIER = 0.85;
// How long trailing inertial wheel ticks are absorbed after a section snap.
const SNAP_LOCK_MS = 420;
// Brief catch window + extra upward wheel delta needed to exit the Archive back to Hero.
const BOUNDARY_CATCH_MS = 240;
const BOUNDARY_EXIT_DELTA = 360;
// Debounce before settling a partial user scroll between Prelude, Hero, and Archive top.
const SETTLE_DEBOUNCE_MS = 320;

function emitScrollCue(state: 'idle' | 'catch' | 'release', progress = 0, step = 0) {
  window.dispatchEvent(
    new CustomEvent('dk:scroll-cue', { detail: { state, progress, step, total: 4 } }),
  );
}

function normalizeWheelDelta(e: WheelEvent): number {
  if (e.deltaMode === 1) return e.deltaY * 32;
  if (e.deltaMode === 2) return e.deltaY * window.innerHeight;
  return e.deltaY;
}

function getSectionStops() {
  const hero = document.querySelector<HTMLElement>('[data-title-card]');
  const archive = document.querySelector<HTMLElement>('#section-carousel');
  const heroTop = hero
    ? Math.round(hero.getBoundingClientRect().top + window.scrollY)
    : window.innerHeight;

  const rawPinStart = archive?.dataset.archiveStart ? Number(archive.dataset.archiveStart) : NaN;
  const archiveTop =
    Number.isFinite(rawPinStart) && rawPinStart > heroTop
      ? Math.round(rawPinStart)
      : archive
        ? Math.round(archive.getBoundingClientRect().top + window.scrollY)
        : heroTop + window.innerHeight;

  return { prelude: 0, hero: heroTop, archive: archiveTop };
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

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const instance = new Lenis({
      lerp: LENIS_LERP,
      wheelMultiplier: WHEEL_MULTIPLIER,
      touchMultiplier: 1,
    });
    instance.on('scroll', ScrollTrigger.update);

    const raf = (time: number) => instance.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    // State for magnetic section detents (Prelude <-> Hero <-> Archive start)
    // and upward boundary resistance at the top of the pinned Archive (DK-001).
    let inArchiveZone = false;
    let boundaryHitAt = 0;
    let upwardAccum = 0;
    let lockUntil = 0;
    let lockDir: 1 | -1 | 0 = 0;
    let lastUserDir: 1 | -1 | 0 = 0;
    let lastUserInputAt = 0;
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

    const scheduleCueIdle = (ms = 1100, resetBoundary = true) => {
      clearCueIdle();
      cueIdleTimer = window.setTimeout(() => {
        cueIdleTimer = null;
        if (resetBoundary) {
          boundaryHitAt = 0;
          upwardAccum = 0;
        }
        emitScrollCue('idle', 0);
      }, ms);
    };

    const snapTo = (target: number, dir: 1 | -1, duration = 0.82) => {
      clearSettle();
      lockDir = dir;
      lockUntil = performance.now() + SNAP_LOCK_MS;
      instance.scrollTo(target, {
        duration,
        easing: (t) => 1 - (1 - t) ** 4,
      });
    };

    const scheduleSectionSettle = () => {
      clearSettle();
      settleTimer = window.setTimeout(() => {
        settleTimer = null;
        if (isScrollBlocked(null)) return;
        const now = performance.now();
        if (now < lockUntil || now - lastUserInputAt > 1800) return;

        const { prelude, hero, archive } = getSectionStops();
        const y = instance.scroll;
        // Only apply magnetic stops in the Prelude <-> Hero <-> Archive-start zone.
        // Continuous smooth scrolling inside the Archive list and Footer stays untouched.
        if (y >= archive - 4 || y <= prelude + 2) return;

        // If Lenis is still gliding briskly, wait one short beat before settling.
        if (Math.abs(instance.velocity) > 1.2) {
          scheduleSectionSettle();
          return;
        }

        const nearHero = Math.abs(y - hero) <= 4;
        if (nearHero) return;

        let dest: number;
        if (y < hero) {
          const span = Math.max(1, hero - prelude);
          const ratio = (y - prelude) / span;
          if (lastUserDir > 0) dest = ratio > 0.42 ? hero : prelude;
          else if (lastUserDir < 0) dest = ratio < 0.58 ? prelude : hero;
          else dest = ratio >= 0.5 ? hero : prelude;
        } else {
          const span = Math.max(1, archive - hero);
          const ratio = (y - hero) / span;
          if (lastUserDir > 0) dest = ratio > 0.42 ? archive : hero;
          else if (lastUserDir < 0) dest = ratio < 0.58 ? hero : archive;
          else dest = ratio >= 0.5 ? archive : hero;
        }

        if (Math.abs(dest - y) > 4) {
          snapTo(dest, dest > y ? 1 : -1, 0.72);
        }
      }, SETTLE_DEBOUNCE_MS);
    };

    const onScroll = () => {
      const { archive } = getSectionStops();
      const y = instance.scroll;
      if (y >= archive - 4) {
        inArchiveZone = true;
      } else if (y < archive - 40 && performance.now() >= lockUntil) {
        inArchiveZone = false;
        boundaryHitAt = 0;
        upwardAccum = 0;
      }
    };
    instance.on('scroll', onScroll);

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || isScrollBlocked(e.target)) return;
      const dy = normalizeWheelDelta(e);
      if (Math.abs(dy) < 0.5) return;

      const now = performance.now();
      const dir: 1 | -1 = dy > 0 ? 1 : -1;
      lastUserInputAt = now;
      lastUserDir = dir;

      // Absorb trailing trackpad/wheel inertia in the same direction during a snap;
      // reversing direction immediately cancels the lock so input stays responsive.
      if (now < lockUntil) {
        if (dir === lockDir) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        lockUntil = 0;
        lockDir = 0;
      }

      const { hero, archive } = getSectionStops();
      const y = instance.scroll;
      if (y >= archive - 4) {
        inArchiveZone = true;
      }
      const projected = instance.targetScroll + dy * WHEEL_MULTIPLIER;

      // 1. Archive top boundary catch (DK-001): scrolling upward back to the top
      //    of the pinned Archive stops cleanly at `archive` instead of overshooting
      //    into the Hero, and requires a deliberate extra upward push to exit.
      if (inArchiveZone && dir < 0) {
        if (y <= archive + 20 || projected < archive) {
          e.preventDefault();
          e.stopImmediatePropagation();
          clearSettle();

          if (boundaryHitAt === 0) {
            boundaryHitAt = now;
            upwardAccum = 0;
            const dist = Math.abs(y - archive);
            if (dist > 2 || Math.abs(instance.targetScroll - archive) > 2) {
              instance.scrollTo(archive, {
                duration: dist > 24 ? 0.24 : 0.12,
                easing: (t) => 1 - (1 - t) ** 3,
              });
            }
            emitScrollCue('catch', 0.25, 1);
            scheduleCueIdle(1100, true);
            return;
          }

          // Ignore the first brief inertia window right after hitting the boundary.
          if (now - boundaryHitAt < BOUNDARY_CATCH_MS) return;

          upwardAccum += Math.abs(dy);
          const progress = Math.min(1, 0.25 + 0.75 * (upwardAccum / BOUNDARY_EXIT_DELTA));
          const step = Math.min(4, 1 + Math.floor((upwardAccum / BOUNDARY_EXIT_DELTA) * 3));
          if (upwardAccum >= BOUNDARY_EXIT_DELTA) {
            inArchiveZone = false;
            boundaryHitAt = 0;
            upwardAccum = 0;
            emitScrollCue('release', 1, 4);
            scheduleCueIdle(520, false);
            snapTo(hero, -1, 0.82);
          } else {
            emitScrollCue('catch', progress, step);
            scheduleCueIdle(1100, true);
          }
          return;
        }
      }

      // Scrolling back down inside the Archive resets any partial upward catch.
      if (dir > 0 && y >= archive - 6) {
        boundaryHitAt = 0;
        upwardAccum = 0;
        clearCueIdle();
        emitScrollCue('idle', 0);
        return;
      }

      // 2. Single downward flick from Prelude: land squarely on the Hero instead
      //    of skipping straight past it into the Archive.
      if (dir > 0 && y < hero - 24 && projected > hero + 24) {
        e.preventDefault();
        e.stopImmediatePropagation();
        snapTo(hero, 1, 0.82);
        return;
      }

      // 3. Single downward flick from Hero: land cleanly on the Archive header
      //    (DK-001) instead of overshooting deep into the list.
      if (dir > 0 && y >= hero - 24 && y < archive - 24 && projected > archive + 48) {
        e.preventDefault();
        e.stopImmediatePropagation();
        inArchiveZone = true;
        snapTo(archive, 1, 0.82);
        return;
      }

      // 4. Single upward flick from Hero: land cleanly at top of Prelude.
      if (dir < 0 && y <= hero + 24 && y > 24 && projected < 0) {
        e.preventDefault();
        e.stopImmediatePropagation();
        snapTo(0, -1, 0.82);
        return;
      }

      // Partial wheel movement inside Prelude <-> Hero <-> Archive-top zone:
      // settle cleanly onto the intended section stop once momentum slows.
      if (y < archive - 4) {
        scheduleSectionSettle();
      }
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
      lastUserInputAt = performance.now();
      lastUserDir = dy > 0 ? 1 : -1;
      const { archive } = getSectionStops();
      if (instance.scroll < archive - 4) {
        scheduleSectionSettle();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false, capture: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    // publish async so children re-render with the instance in hand
    const id = setTimeout(() => setLenis(instance), 0);

    return () => {
      clearSettle();
      clearCueIdle();
      emitScrollCue('idle', 0);
      window.removeEventListener('wheel', onWheel, { capture: true });
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      clearTimeout(id);
      gsap.ticker.remove(raf);
      instance.destroy();
      setLenis(null);
    };
  }, []);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}
