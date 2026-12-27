/**
 * Pure state machine for magnetic section detents (Prelude <-> Hero <-> Archive)
 * and the upward boundary catch at the top of the pinned Archive (DK-001).
 *
 * Intentionally free of `@/` path aliases and `gsap`/`lenis` imports so Node's
 * native test runner can import it directly.
 */

export const LENIS_LERP = 0.145;
export const WHEEL_MULTIPLIER = 0.85;
// How long trailing inertial wheel ticks are absorbed after a section snap.
export const SNAP_LOCK_MS = 420;
// Longer lock when landing on the closed Iris portal from Slide 3 so trailing
// scroll momentum never cracks the Iris open before the visitor sees WELCOME TO.
export const PORTAL_LANDING_LOCK_MS = 1050;
// Brief catch window + extra upward wheel delta needed to exit the Archive back to Hero.
export const BOUNDARY_CATCH_MS = 240;
export const BOUNDARY_EXIT_DELTA = 360;
// Debounce before settling a partial user scroll between Prelude, Hero, and Archive top.
export const SETTLE_DEBOUNCE_MS = 320;
export const CUE_TOTAL_STEPS = 4;

export type ScrollZone = 'prelude' | 'hero' | 'archive';
export type ScrollCueState = 'idle' | 'catch' | 'release';
export type ScrollEasing = 'quartOut' | 'cinemaInOut';

export interface ScrollCueDetail {
  state: ScrollCueState;
  progress: number;
  step: number;
  total: 4;
}

export interface ScrollStops {
  prelude: number;
  heroTop: number;
  hero: number;
  archive: number;
  carouselStops: number[];
}

export type ScrollControlState =
  | { kind: 'free'; inArchiveZone: boolean }
  | { kind: 'snapping'; dir: 1 | -1; until: number; inArchiveZone: boolean }
  | { kind: 'catching'; boundaryHitAt: number; upwardAccum: number; step: 1 | 2 | 3 | 4 }
  | { kind: 'releasing'; dir: -1; until: number };

export interface ScrollMachineState {
  control: ScrollControlState;
  cuePhase: ScrollCueState;
  lastUserDir: 1 | -1 | 0;
  lastUserInputAt: number;
}

export type ScrollEffect =
  | { type: 'absorb' }
  | { type: 'clearSettle' }
  | { type: 'scheduleSettle' }
  | { type: 'clearCueIdle' }
  | { type: 'scheduleCueIdle'; ms: number }
  | { type: 'emitCue'; detail: ScrollCueDetail }
  | { type: 'catchSnap'; target: number; duration: number }
  | { type: 'snapTo'; target: number; dir: 1 | -1; duration: number; easing: ScrollEasing };

export type ScrollEvent =
  | {
      type: 'WHEEL_INPUT';
      dy: number;
      now: number;
      y: number;
      targetScroll: number;
      stops: ScrollStops;
    }
  | { type: 'SCROLL_UPDATE'; now: number; y: number; stops: ScrollStops }
  | { type: 'CUE_IDLE_TIMEOUT' }
  | { type: 'SNAP_EXPIRED'; now: number }
  | { type: 'STOP_REFRESH'; now: number; y: number; stops: ScrollStops }
  | { type: 'TOUCH_END'; dir: 1 | -1; now: number; y: number; stops: ScrollStops }
  | {
      type: 'SETTLE_FIRED';
      now: number;
      y: number;
      velocity: number;
      stops: ScrollStops;
    };

export function createScrollMachineState(): ScrollMachineState {
  return {
    control: { kind: 'free', inArchiveZone: false },
    cuePhase: 'idle',
    lastUserDir: 0,
    lastUserInputAt: 0,
  };
}

export function getScrollZone(y: number, stops: ScrollStops): ScrollZone {
  if (!Number.isFinite(y) || !isValidStops(stops)) return 'prelude';
  if (y >= stops.archive - 4) return 'archive';
  if (y >= stops.hero - 24) return 'hero';
  return 'prelude';
}

function isValidStops(stops: ScrollStops): boolean {
  return (
    Number.isFinite(stops.prelude) &&
    Number.isFinite(stops.heroTop) &&
    Number.isFinite(stops.hero) &&
    Number.isFinite(stops.archive) &&
    stops.carouselStops.every((stop) => Number.isFinite(stop))
  );
}

function makeCue(state: ScrollCueState, progress = 0, step = 0): ScrollCueDetail {
  return { state, progress, step, total: CUE_TOTAL_STEPS };
}

function isInArchiveZone(control: ScrollControlState, y: number, stops: ScrollStops): boolean {
  if (y >= stops.archive - 4) return true;
  if (control.kind === 'catching') return true;
  if (control.kind === 'free' || control.kind === 'snapping') return control.inArchiveZone;
  return false;
}

export function computeSettleTarget(
  y: number,
  lastUserDir: 1 | -1 | 0,
  stops: ScrollStops,
): number | null {
  if (!Number.isFinite(y) || !isValidStops(stops)) return null;
  const { prelude, hero, archive, carouselStops } = stops;
  if (y >= archive - 4 || y <= prelude + 2) return null;

  const nearAnyStop = carouselStops.some((stop) => Math.abs(y - stop) <= 6);
  if (nearAnyStop) return null;

  let dest: number;
  if (y < hero) {
    let prevStop = carouselStops[0] ?? 0;
    let nextStop = hero;
    for (const stop of carouselStops) {
      if (stop <= y) prevStop = stop;
      if (stop > y) {
        nextStop = stop;
        break;
      }
    }
    const span = Math.max(1, nextStop - prevStop);
    const ratio = (y - prevStop) / span;
    if (lastUserDir > 0) dest = ratio > 0.25 ? nextStop : prevStop;
    else if (lastUserDir < 0) dest = ratio < 0.75 ? prevStop : nextStop;
    else dest = ratio >= 0.5 ? nextStop : prevStop;
  } else {
    const span = Math.max(1, archive - hero);
    const ratio = (y - hero) / span;
    if (lastUserDir > 0) dest = ratio > 0.42 ? archive : hero;
    else if (lastUserDir < 0) dest = ratio < 0.58 ? hero : archive;
    else dest = ratio >= 0.5 ? archive : hero;
  }

  return Math.abs(dest - y) > 4 ? dest : null;
}

export function reduceScrollState(
  state: ScrollMachineState,
  event: ScrollEvent,
): { state: ScrollMachineState; effects: ScrollEffect[] } {
  const effects: ScrollEffect[] = [];

  switch (event.type) {
    case 'CUE_IDLE_TIMEOUT': {
      // Clear only the visual cue (and any stale catch state); never cancel an active
      // snapping/releasing wheel-inertia lock.
      const nextControl: ScrollControlState =
        state.control.kind === 'catching'
          ? { kind: 'free', inArchiveZone: true }
          : state.control;
      effects.push({ type: 'emitCue', detail: makeCue('idle', 0, 0) });
      return {
        state: {
          ...state,
          control: nextControl,
          cuePhase: 'idle',
        },
        effects,
      };
    }

    case 'SNAP_EXPIRED': {
      if (!Number.isFinite(event.now)) return { state, effects };
      if (
        (state.control.kind === 'snapping' || state.control.kind === 'releasing') &&
        event.now >= state.control.until
      ) {
        return {
          state: {
            ...state,
            control: {
              kind: 'free',
              inArchiveZone:
                state.control.kind === 'snapping' ? state.control.inArchiveZone : false,
            },
          },
          effects,
        };
      }
      return { state, effects };
    }

    case 'SCROLL_UPDATE': {
      const { now, y, stops } = event;
      if (!Number.isFinite(now) || !Number.isFinite(y) || !isValidStops(stops)) {
        return { state, effects };
      }
      let nextControl = state.control;
      let nextCuePhase = state.cuePhase;

      if (y >= stops.archive - 4) {
        if (nextControl.kind === 'free' && !nextControl.inArchiveZone) {
          nextControl = { kind: 'free', inArchiveZone: true };
        } else if (nextControl.kind === 'snapping' && !nextControl.inArchiveZone) {
          nextControl = { ...nextControl, inArchiveZone: true };
        } else if (nextControl.kind === 'releasing' && now >= nextControl.until) {
          nextControl = { kind: 'free', inArchiveZone: true };
        }
      } else if (y < stops.archive - 40) {
        const lockActive =
          (nextControl.kind === 'snapping' || nextControl.kind === 'releasing') &&
          now < nextControl.until;
        if (!lockActive) {
          if (nextControl.kind === 'catching') {
            nextControl = { kind: 'free', inArchiveZone: false };
            if (nextCuePhase === 'catch') {
              nextCuePhase = 'idle';
              effects.push({ type: 'clearCueIdle' });
              effects.push({ type: 'emitCue', detail: makeCue('idle', 0, 0) });
            }
          } else if (nextControl.kind !== 'free' || nextControl.inArchiveZone) {
            nextControl = { kind: 'free', inArchiveZone: false };
          }
        }
      }

      if (nextControl === state.control && nextCuePhase === state.cuePhase) {
        return { state, effects };
      }
      return {
        state: { ...state, control: nextControl, cuePhase: nextCuePhase },
        effects,
      };
    }

    case 'STOP_REFRESH': {
      const { now, y, stops } = event;
      if (!Number.isFinite(now) || !Number.isFinite(y) || !isValidStops(stops)) {
        return { state, effects };
      }
      let nextControl = state.control;
      let nextCuePhase = state.cuePhase;

      if (y >= stops.archive - 4) {
        if (nextControl.kind === 'free' && !nextControl.inArchiveZone) {
          nextControl = { kind: 'free', inArchiveZone: true };
        }
      } else if (y < stops.archive - 40) {
        const lockActive =
          (nextControl.kind === 'snapping' || nextControl.kind === 'releasing') &&
          now < nextControl.until;
        if (!lockActive && nextControl.kind === 'catching') {
          nextControl = { kind: 'free', inArchiveZone: false };
          if (nextCuePhase === 'catch') {
            nextCuePhase = 'idle';
            effects.push({ type: 'clearCueIdle' });
            effects.push({ type: 'emitCue', detail: makeCue('idle', 0, 0) });
          }
        } else if (!lockActive && nextControl.kind === 'free' && nextControl.inArchiveZone) {
          nextControl = { kind: 'free', inArchiveZone: false };
        }
      }

      if (nextControl === state.control && nextCuePhase === state.cuePhase) {
        return { state, effects };
      }
      return {
        state: { ...state, control: nextControl, cuePhase: nextCuePhase },
        effects,
      };
    }

    case 'TOUCH_END': {
      if (!Number.isFinite(event.now) || !Number.isFinite(event.y) || !isValidStops(event.stops)) {
        return { state, effects };
      }
      const nextState: ScrollMachineState = {
        ...state,
        lastUserInputAt: event.now,
        lastUserDir: event.dir,
      };
      if (event.y < event.stops.archive - 4) {
        effects.push({ type: 'scheduleSettle' });
      }
      return { state: nextState, effects };
    }

    case 'SETTLE_FIRED': {
      const { now, y, velocity, stops } = event;
      if (
        !Number.isFinite(now) ||
        !Number.isFinite(y) ||
        !Number.isFinite(velocity) ||
        !isValidStops(stops)
      ) {
        return { state, effects };
      }
      if (
        ((state.control.kind === 'snapping' || state.control.kind === 'releasing') &&
          now < state.control.until) ||
        now - state.lastUserInputAt > 1800
      ) {
        return { state, effects };
      }
      if (y >= stops.archive - 4 || y <= stops.prelude + 2) {
        return { state, effects };
      }
      if (Math.abs(velocity) > 1.2) {
        effects.push({ type: 'scheduleSettle' });
        return { state, effects };
      }

      const dest = computeSettleTarget(y, state.lastUserDir, stops);
      if (dest === null) return { state, effects };

      const dir: 1 | -1 = dest > y ? 1 : -1;
      effects.push({ type: 'clearSettle' });
      effects.push({ type: 'snapTo', target: dest, dir, duration: 0.85, easing: 'quartOut' });
      return {
        state: {
          ...state,
          control: {
            kind: 'snapping',
            dir,
            until: now + SNAP_LOCK_MS,
            inArchiveZone: dest >= stops.archive - 4,
          },
        },
        effects,
      };
    }

    case 'WHEEL_INPUT': {
      const { dy, now, y, targetScroll, stops } = event;
      if (
        !Number.isFinite(dy) ||
        !Number.isFinite(now) ||
        !Number.isFinite(y) ||
        !Number.isFinite(targetScroll) ||
        !isValidStops(stops) ||
        Math.abs(dy) < 0.5
      ) {
        return { state, effects };
      }

      const dir: 1 | -1 = dy > 0 ? 1 : -1;
      let control = state.control;
      let cuePhase = state.cuePhase;

      // Absorb trailing trackpad/wheel inertia in the same direction during a snap;
      // reversing direction immediately cancels the lock so input stays responsive.
      if (control.kind === 'snapping' || control.kind === 'releasing') {
        if (now < control.until) {
          if (dir === control.dir) {
            effects.push({ type: 'absorb' });
            return {
              state: {
                ...state,
                lastUserInputAt: now,
                lastUserDir: dir,
              },
              effects,
            };
          }
        }
        control = {
          kind: 'free',
          inArchiveZone: control.kind === 'snapping' ? control.inArchiveZone : false,
        };
      }

      const inArchiveZone = isInArchiveZone(control, y, stops);
      const projected = targetScroll + dy * WHEEL_MULTIPLIER;

      // 1. Archive top boundary catch (DK-001): scrolling upward back to the top
      //    of the pinned Archive stops cleanly at `archive` instead of overshooting
      //    into the Hero, and requires a deliberate extra upward push to exit.
      if (inArchiveZone && dir < 0) {
        if (y <= stops.archive + 20 || projected < stops.archive) {
          effects.push({ type: 'absorb' });
          effects.push({ type: 'clearSettle' });

          if (control.kind !== 'catching') {
            const dist = Math.abs(y - stops.archive);
            if (dist > 2 || Math.abs(targetScroll - stops.archive) > 2) {
              effects.push({
                type: 'catchSnap',
                target: stops.archive,
                duration: dist > 24 ? 0.24 : 0.12,
              });
            }
            effects.push({ type: 'emitCue', detail: makeCue('catch', 0.25, 1) });
            effects.push({ type: 'scheduleCueIdle', ms: 1800 });
            return {
              state: {
                control: {
                  kind: 'catching',
                  boundaryHitAt: now,
                  upwardAccum: 0,
                  step: 1,
                },
                cuePhase: 'catch',
                lastUserDir: dir,
                lastUserInputAt: now,
              },
              effects,
            };
          }

          // Ignore the first brief inertia window right after hitting the boundary.
          if (now - control.boundaryHitAt < BOUNDARY_CATCH_MS) {
            return {
              state: {
                control,
                cuePhase,
                lastUserDir: dir,
                lastUserInputAt: now,
              },
              effects,
            };
          }

          const upwardAccum = control.upwardAccum + Math.abs(dy);
          if (upwardAccum >= BOUNDARY_EXIT_DELTA) {
            effects.push({ type: 'emitCue', detail: makeCue('release', 1, 4) });
            effects.push({ type: 'scheduleCueIdle', ms: 520 });
            effects.push({ type: 'clearSettle' });
            effects.push({
              type: 'snapTo',
              target: stops.hero,
              dir: -1,
              duration: 0.82,
              easing: 'quartOut',
            });
            return {
              state: {
                control: { kind: 'releasing', dir: -1, until: now + SNAP_LOCK_MS },
                cuePhase: 'release',
                lastUserDir: dir,
                lastUserInputAt: now,
              },
              effects,
            };
          }

          const progress = Math.min(1, 0.25 + 0.75 * (upwardAccum / BOUNDARY_EXIT_DELTA));
          const step = Math.min(
            CUE_TOTAL_STEPS,
            1 + Math.floor((upwardAccum / BOUNDARY_EXIT_DELTA) * 3),
          ) as 1 | 2 | 3 | 4;
          effects.push({ type: 'emitCue', detail: makeCue('catch', progress, step) });
          effects.push({ type: 'scheduleCueIdle', ms: 1800 });
          return {
            state: {
              control: {
                kind: 'catching',
                boundaryHitAt: control.boundaryHitAt,
                upwardAccum,
                step,
              },
              cuePhase: 'catch',
              lastUserDir: dir,
              lastUserInputAt: now,
            },
            effects,
          };
        }
      }

      // Scrolling back down inside the Archive resets any partial upward catch.
      if (dir > 0 && y >= stops.archive - 6) {
        if (control.kind === 'catching' || cuePhase !== 'idle') {
          effects.push({ type: 'clearCueIdle' });
          effects.push({ type: 'emitCue', detail: makeCue('idle', 0, 0) });
        } else {
          // Preserve existing behavior when scrolling down inside archive
          effects.push({ type: 'clearCueIdle' });
          effects.push({ type: 'emitCue', detail: makeCue('idle', 0, 0) });
        }
        return {
          state: {
            control: { kind: 'free', inArchiveZone: true },
            cuePhase: 'idle',
            lastUserDir: dir,
            lastUserInputAt: now,
          },
          effects,
        };
      }

      // If we were catching and left the boundary condition (e.g., scrolled far down), reset to free.
      if (control.kind === 'catching') {
        control = { kind: 'free', inArchiveZone };
        if (cuePhase === 'catch') {
          cuePhase = 'idle';
          effects.push({ type: 'clearCueIdle' });
          effects.push({ type: 'emitCue', detail: makeCue('idle', 0, 0) });
        }
      } else {
        control = { kind: 'free', inArchiveZone };
      }

      // 2. Massive single downward flick from Prelude or portal: glide
      //    deliberately through the opening iris and land squarely on the
      //    settled Hero instead of skipping straight past it into the Archive.
      if (dir > 0 && y < stops.hero - 24 && dy >= 1500) {
        effects.push({ type: 'absorb' });
        effects.push({ type: 'clearSettle' });
        effects.push({
          type: 'snapTo',
          target: stops.hero,
          dir: 1,
          duration: 1.15,
          easing: 'quartOut',
        });
        return {
          state: {
            control: { kind: 'snapping', dir: 1, until: now + SNAP_LOCK_MS, inArchiveZone: false },
            cuePhase,
            lastUserDir: dir,
            lastUserInputAt: now,
          },
          effects,
        };
      }

      // 2b. One-slide-at-a-time magnetic carousel stepping across Prelude
      //     Panels 1 -> 2 -> 3 -> Option A Portal -> Title Card (and back up).
      if (stops.carouselStops.length > 2 && y <= stops.hero + 24 && Math.abs(dy) >= 35) {
        if (dir > 0 && y < stops.hero - 16) {
          const next = stops.carouselStops.find((stop) => stop > y + 24);
          if (next !== undefined) {
            const isOpeningGlide = y < 40 && next === stops.carouselStops[1];
            const isLandingOnPortal =
              stops.hero > stops.heroTop + 40 && Math.abs(next - stops.heroTop) <= 8;
            const lockMs = isLandingOnPortal ? PORTAL_LANDING_LOCK_MS : SNAP_LOCK_MS;
            effects.push({ type: 'absorb' });
            effects.push({ type: 'clearSettle' });
            effects.push({
              type: 'snapTo',
              target: next,
              dir: 1,
              duration: isOpeningGlide ? 1.35 : 0.92,
              easing: isOpeningGlide ? 'cinemaInOut' : 'quartOut',
            });
            return {
              state: {
                control: {
                  kind: 'snapping',
                  dir: 1,
                  until: now + lockMs,
                  inArchiveZone: false,
                },
                cuePhase,
                lastUserDir: dir,
                lastUserInputAt: now,
              },
              effects,
            };
          }
        } else if (dir < 0 && y > 16) {
          let prev: number | undefined;
          for (let i = stops.carouselStops.length - 1; i >= 0; i -= 1) {
            if (stops.carouselStops[i] < y - 24) {
              prev = stops.carouselStops[i];
              break;
            }
          }
          if (prev !== undefined) {
            const isReturnToPrelude = prev === 0;
            effects.push({ type: 'absorb' });
            effects.push({ type: 'clearSettle' });
            effects.push({
              type: 'snapTo',
              target: prev,
              dir: -1,
              duration: isReturnToPrelude ? 1.2 : 0.92,
              easing: isReturnToPrelude ? 'cinemaInOut' : 'quartOut',
            });
            return {
              state: {
                control: {
                  kind: 'snapping',
                  dir: -1,
                  until: now + SNAP_LOCK_MS,
                  inArchiveZone: false,
                },
                cuePhase,
                lastUserDir: dir,
                lastUserInputAt: now,
              },
              effects,
            };
          }
        }
      }

      // 3. Single downward flick from Hero: land cleanly on the Archive header (DK-001).
      if (
        dir > 0 &&
        y >= stops.hero - 24 &&
        y < stops.archive - 24 &&
        projected > stops.archive + 48
      ) {
        effects.push({ type: 'absorb' });
        effects.push({ type: 'clearSettle' });
        effects.push({
          type: 'snapTo',
          target: stops.archive,
          dir: 1,
          duration: 0.82,
          easing: 'quartOut',
        });
        return {
          state: {
            control: { kind: 'snapping', dir: 1, until: now + SNAP_LOCK_MS, inArchiveZone: true },
            cuePhase,
            lastUserDir: dir,
            lastUserInputAt: now,
          },
          effects,
        };
      }

      // 4. Single upward flick from Hero: land cleanly at top of Prelude.
      if (dir < 0 && y <= stops.hero + 24 && y > 24 && projected < 0) {
        effects.push({ type: 'absorb' });
        effects.push({ type: 'clearSettle' });
        effects.push({
          type: 'snapTo',
          target: 0,
          dir: -1,
          duration: 0.82,
          easing: 'quartOut',
        });
        return {
          state: {
            control: { kind: 'snapping', dir: -1, until: now + SNAP_LOCK_MS, inArchiveZone: false },
            cuePhase,
            lastUserDir: dir,
            lastUserInputAt: now,
          },
          effects,
        };
      }

      // Partial wheel movement inside Prelude <-> Hero <-> Archive-top zone.
      if (y < stops.archive - 4) {
        effects.push({ type: 'scheduleSettle' });
      }

      return {
        state: {
          control,
          cuePhase,
          lastUserDir: dir,
          lastUserInputAt: now,
        },
        effects,
      };
    }
  }
}
