'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import {
  createLoaderState,
  reduceLoaderState,
  type LoaderEvent,
  type LoaderSignal,
} from '@/lib/loaderStateMachine';
import { MARK_ASPECT, MARK_RAYS, MARK_VIEWBOX } from './loader-mark-rays';

const INTRO_FLAG = 'dk-intro';

// 0–9 then 0 again, so a column can roll 9 → 0 without a visual jump
const DIGIT_STACK = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

const smooth = (t: number) => t * t * (3 - 2 * t);

function setDigitTransform(el: HTMLElement | undefined, pos: number) {
  if (el) el.style.transform = `translate3d(0, ${-pos * (100 / 11)}%, 0)`;
}

/**
 * Loading screen (plans/008) — the treasure mark develops on ink while a
 * frame counter climbs 000 → 100 from real loading signals (fonts, loader
 * art, curator portrait, window load). At 100 the counter drops away and the
 * chest settles while the ink lifts, so the Prelude is already moving
 * underneath. (It used to fly to the fixed Reel Mark; that mark now lives in
 * the Archive header and scrolls with the page.)
 *
 * Adaptive: ≥1.2s brand beat (0.6s on save-data / 2g), finishes the moment
 * the signals are in, hard-capped at 2.8s (1.6s lean). Runs once per
 * session — the pre-paint script in layout.tsx sets `html.intro-pending`.
 * First paint needs no JS: the mark, ring track and 000 are server markup,
 * the develop wipe and ray flicker are CSS.
 */
export function LoadingScreen() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const html = document.documentElement;
    if (!html.classList.contains('intro-pending')) return;

    const page = document.getElementById('page-content');
    let state = createLoaderState();
    let disposed = false;
    let holdTween: gsap.core.Tween | null = null;
    let tl: gsap.core.Timeline | undefined;

    // Event + session flag fire once, as early as the exit allows — the
    // Prelude listens for the event, not for the overlay's removal.
    const emitIntroDone = () => {
      try {
        sessionStorage.setItem(INTRO_FLAG, '1');
      } catch {
        /* private mode — intro just replays next visit */
      }
      window.dispatchEvent(new Event('dk:intro:done'));
    };

    const applyFinish = () => {
      page?.removeAttribute('inert');
      html.classList.remove('intro-pending');
    };

    const isPhone = window.matchMedia('(max-width: 767px)').matches;

    const q = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel);
    const bg = q('[data-loader-bg]');
    const markEl = q('[data-loader-mark]');
    const ring = q('[data-loader-ring]');
    const count = q('[data-loader-count]');
    const caption = q('[data-loader-caption]');
    const skipBtn = q<HTMLButtonElement>('[data-skip]');
    const stacks = Array.from(root.querySelectorAll<HTMLElement>('[data-loader-stack]'));

    // ── adaptive budget ────────────────────────────────────────────────
    const conn = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    const lean = !!conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? '');
    const minMs = lean ? 600 : 1200;
    const capMs = lean ? 1600 : 2800;

    // ── the counter ───────────────────────────────────────────────────
    let lastPlacedValue = -1;
    const place = (value: number) => {
      if (Math.abs(value - lastPlacedValue) <= 0.002 && value !== 100) return;
      lastPlacedValue = value;
      // value 0–100, continuous — every column rolls the reel (transitions.dev
      // feel): units slide *fractionally* between cells instead of snapping
      // cell-per-cell (a snapped float at ~20 jumps/s reads as strobe), tens
      // slide across each 9 → 0 carry, and hundreds slide only across 99 → 100.
      const [hundreds, tens, units] = stacks;
      const u = value % 10;
      const t = Math.floor(value / 10) + smooth(Math.min(Math.max((value % 10) - 9, 0), 1));
      const h = Math.min(Math.max(value - 99, 0), 1);
      setDigitTransform(hundreds, h);
      setDigitTransform(tens, t);
      setDigitTransform(units, u);
    };

    const t0 = performance.now();
    let last = t0;
    let shown = 0; // 0–1, eased toward the goal
    let lastInt = -1;

    const onTick = () => {
      if (disposed || state.phase !== 'counting') return;
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const elapsed = now - t0;

      // never ahead of the real signals, never behind the brand-beat ramp
      const ramp = 1 - (1 - Math.min(elapsed / minMs, 1)) ** 2;
      const goal = elapsed >= capMs ? 1 : Math.min(state.target, ramp);
      shown += (goal - shown) * (1 - Math.exp(-dt * 9));
      if (goal === 1 && shown > 0.995) shown = 1;

      const value = shown * 100;
      place(value);
      const whole = Math.floor(value);
      if (!isPhone && whole !== lastInt) {
        lastInt = whole;
        ring?.style.setProperty('--p', String(whole));
      }

      if (shown === 1) {
        gsap.ticker.remove(onTick);
        dispatch({ type: 'COUNTER_REACHED_100' });
      }
    };

    let ctx: gsap.Context | null = null;

    const killAnimations = () => {
      gsap.ticker.remove(onTick);
      holdTween?.kill();
      holdTween = null;
      tl?.kill();
      tl = undefined;
    };

    const dispatch = (event: LoaderEvent) => {
      if (disposed) return;
      const next = reduceLoaderState(state, event);
      state = next.state;
      for (const effect of next.effects) {
        switch (effect.type) {
          case 'startHoldDelay': {
            const schedule = () => {
              holdTween = gsap.delayedCall(0.14, () => {
                holdTween = null;
                dispatch({ type: 'HOLD_COMPLETE' });
              });
            };
            if (ctx) ctx.add(schedule);
            else schedule();
            break;
          }
          case 'startExitTimeline': {
            // Exit: counter drops, chest settles, ink lifts.
            // The Reel Mark lives in the Archive header and scrolls with the page,
            // so the chest settles in place while the Prelude starts underneath.
            const startExit = () => {
              tl = gsap.timeline({ onComplete: () => dispatch({ type: 'COMPLETE' }) });
              tl.to(skipBtn, { opacity: 0, duration: 0.2, ease: 'power2.out' }, 0)
                .to(count, { y: 48, opacity: 0, duration: 0.4, ease: 'power3.out' }, 0);
              if (!isPhone) {
                tl.to(caption, { opacity: 0, duration: 0.25, ease: 'power2.out' }, 0).to(
                  markEl,
                  { scale: 0.92, opacity: 0, duration: 0.45, ease: 'power3.out' },
                  0.1,
                );
              }
              tl.to(bg, { opacity: 0, duration: 0.4, ease: 'power2.out' }, 0.25).call(
                () => dispatch({ type: 'EXIT_SIGNAL_DONE' }),
                undefined,
                0.35,
              );
            };
            if (ctx) ctx.add(startExit);
            else startExit();
            break;
          }
          case 'killAll':
            killAnimations();
            break;
          case 'signalDone':
            emitIntroDone();
            break;
          case 'finish':
            applyFinish();
            break;
        }
      }
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dispatch({ type: 'REDUCED_MOTION' });
      return;
    }

    // The overlay is the only thing on screen — take the page underneath out
    // of the tab order and the accessibility tree until the intro is done.
    page?.setAttribute('inert', '');
    dispatch({ type: 'START' });

    const signal = (key: LoaderSignal) => dispatch({ type: 'SIGNAL_ARRIVED', key });

    void document.fonts.ready.then(() => signal('fonts'));

    const onLoad = () => signal('load');
    if (document.readyState === 'complete') signal('load');
    else window.addEventListener('load', onLoad, { once: true });

    if (isPhone) {
      // Phone shows the numbers-only counter, so skip probing chest/ring SVG art.
      signal('assets');
    } else {
      // the loader art is CSS-masked, so probe the same URLs (cache-shared)
      void Promise.all(
        ['/loader/mark-chest.svg', '/loader/mark-ring.svg'].map(
          (src) =>
            new Promise<void>((resolve) => {
              const img = new Image();
              // same CORS mode as the CSS mask fetch, so the preload and the
              // browser cache are shared instead of fetching twice
              img.crossOrigin = 'anonymous';
              const done = () => resolve();
              img.addEventListener('load', done, { once: true });
              img.addEventListener('error', done, { once: true });
              img.src = src;
            }),
        ),
      ).then(() => signal('assets'));
    }

    // the Prelude portrait — whichever source <picture> picked
    const portrait = document.querySelector<HTMLImageElement>('img[src*="curator-portrait"]');
    if (portrait) {
      portrait.decode().then(
        () => signal('portrait'),
        () => signal('portrait'),
      );
    } else {
      signal('portrait');
    }

    ctx = gsap.context(() => {
      gsap.ticker.add(onTick);
    }, root);

    // Guarded so click, the skip button, and Escape can't finish twice.
    const skip = () => {
      if (!html.classList.contains('intro-pending')) return;
      dispatch({ type: 'SKIP' });
    };
    // Clicking anywhere on the overlay skips — the skip button's click
    // bubbles up to this same handler.
    root.addEventListener('click', skip, { once: true });

    // Keyboard escape hatch. Escape works anywhere; the page behind is
    // inert, so the skip button is the only tab stop (Enter/Space work
    // natively). It isn't auto-focused: a programmatic focus ring on first
    // paint reads as a glitch for pointer users.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // The listener lives for the session; never swallow Escape once the
      // intro is gone.
      if (!html.classList.contains('intro-pending')) return;
      event.preventDefault();
      skip();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      disposed = true;
      gsap.ticker.remove(onTick);
      holdTween?.kill();
      holdTween = null;
      tl?.kill();
      tl = undefined;
      ctx?.revert();
      window.removeEventListener('load', onLoad);
      root.removeEventListener('click', skip);
      window.removeEventListener('keydown', onKeyDown);
      page?.removeAttribute('inert');
    };
  }, []);

  return (
    <div
      ref={rootRef}
      data-intro-overlay
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-100"
    >
      <span className="sr-only">Loading Drishyakosh</span>

      <div data-loader-bg aria-hidden className="absolute inset-0 bg-landing" />

      <div className="loader-stage" aria-hidden>
        <div
          data-loader-mark
          className="loader-mark"
          style={{ '--mark-aspect': MARK_ASPECT } as CSSProperties}
        >
          <span className="loader-layer loader-ring-track" />
          <span data-loader-ring className="loader-layer loader-ring-fill" />
          <span className="loader-layer loader-chest" />
          <svg className="loader-rays" viewBox={MARK_VIEWBOX} fillRule="evenodd" focusable="false">
            {MARK_RAYS.map((d, i) => (
              <path key={i} d={d} style={{ '--i': i } as CSSProperties} />
            ))}
          </svg>
        </div>
        <p data-loader-caption lang="hi" className="loader-caption">
          दृश्यकोश
        </p>
      </div>

      <div data-loader-count aria-hidden className="loader-count">
        {[0, 1, 2].map((col) => (
          <span key={col} className="loader-col">
            <span data-loader-stack className="loader-stack">
              {DIGIT_STACK.map((digit, i) => (
                <span key={i} data-d={digit}>
                  {digit}
                </span>
              ))}
            </span>
          </span>
        ))}
      </div>

      <button type="button" data-skip className="loader-skip">
        <span className="loader-skip-touch">Tap to skip</span>
        <span className="loader-skip-pointer">Click or Esc to skip</span>
      </button>
    </div>
  );
}
