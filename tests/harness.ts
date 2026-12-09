import { type Page } from '@playwright/test';

/**
 * Shared boot + settle helpers.
 *
 * Every spec used to pay a flat `networkidle` wait plus 600–3000ms of blind
 * sleeps. `networkidle` never settles on some Next dev-server navigations
 * (the request stays open), which is what made the flash-detection ride test
 * hang for the full 60s timeout. The helpers below wait on the app's own
 * signals instead, so they are both faster and deterministic:
 *
 * - The ReelIndex pin range (`dataset.archiveStart` / `archiveEnd`) is
 *   written by its ScrollTrigger `onRefresh`, which runs after
 *   `document.fonts.ready` — so it proves GSAP, the pin and the fonts are all
 *   in place.
 * - `html.intro-pending` is dropped exactly when the Intro Sequence hands over
 *   (see **Intro Gate** in CONTEXT.md and `src/lib/introGate.ts`).
 *
 * The Intro Sequence runs once per browsing session (`dk-intro`), so specs
 * that are not about the intro start the session as a replay and skip it.
 *
 * Vocabulary: the section is the **ReelIndex** (CONTEXT.md). Its DOM id is
 * still `#section-carousel` and its pin hooks are still `data-archive-*`; both
 * are stale names for it. The helpers are named after the glossary term, and
 * read the stale hooks only because that is what the app writes today.
 */

export type PinRange = { start: number; end: number };

/** Seed the session flag so the Intro Sequence does not replay. */
const skipIntro = async (page: Page) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('dk-intro', '1');
    } catch {
      /* private mode — the intro replays, the waits below still resolve */
    }
  });
};

export const reelIndexPin = (page: Page): Promise<PinRange> =>
  page.evaluate(() => {
    const section = document.querySelector('#section-carousel') as HTMLElement;
    return {
      start: Number(section.dataset.archiveStart),
      end: Number(section.dataset.archiveEnd),
    };
  });

/**
 * Wait until the ReelIndex pin has published a start that holds still. The
 * hooks are read as `data-archive-*` because that is what the app writes.
 */
export const waitForReelIndexReady = async (page: Page) => {
  // drop any marker from an earlier wait so this call cannot resolve stale
  await page.evaluate(() => {
    delete (window as unknown as { __dkPinStart?: number }).__dkPinStart;
  });
  await page.waitForFunction(
    () => {
      const state = window as unknown as {
        __dkPinStart?: number;
        __dkPinFrames?: number;
      };
      const section = document.querySelector('#section-carousel');
      const start = Number((section as HTMLElement | null)?.dataset.archiveStart);
      if (!Number.isFinite(start) || start <= 0) return false;
      if (state.__dkPinStart !== start) {
        state.__dkPinStart = start;
        state.__dkPinFrames = 0;
        return false;
      }
      state.__dkPinFrames = (state.__dkPinFrames ?? 0) + 1;
      return state.__dkPinFrames >= 3;
    },
    null,
    { timeout: 15_000 },
  );
};

/** Resolve when scrollY has not moved for `quietFrames` frames. */
export const waitForScrollSettle = (
  page: Page,
  { quietFrames = 4, minMs = 100, timeout = 5_000 } = {},
) =>
  page.evaluate(
    ({ quietFrames, minMs, timeout }) =>
      new Promise<void>((resolve) => {
        const started = performance.now();
        let last = window.scrollY;
        let stable = 0;
        const frame = () => {
          const current = window.scrollY;
          stable = Math.abs(current - last) < 0.5 ? stable + 1 : 0;
          last = current;
          if (
            (stable >= quietFrames && performance.now() - started >= minMs) ||
            performance.now() - started >= timeout
          ) {
            resolve();
          } else {
            requestAnimationFrame(frame);
          }
        };
        requestAnimationFrame(frame);
      }),
    { quietFrames, minMs, timeout },
  );

/** Let the compositor and ScrollTrigger run a fixed number of frames. */
export const waitForFrames = (page: Page, frames = 3) =>
  page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let left = count;
        const frame = () => (--left <= 0 ? resolve() : requestAnimationFrame(frame));
        requestAnimationFrame(frame);
      }),
    frames,
  );

/** Scroll, then wait for the scroll and the scrub to come to rest. */
export const scrollToY = async (page: Page, y: number) => {
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await waitForScrollSettle(page);
};

/** Plain load, then the **Intro Gate**. No `networkidle`. */
export const gotoHome = async (page: Page, url = '/') => {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(
    () => !document.documentElement.classList.contains('intro-pending'),
    null,
    { timeout: 20_000 },
  );
};

/**
 * Open the ReelIndex at its pin start, on a replay session. Replaces the old
 * `networkidle` + 3000ms + scroll + 500ms.
 */
export const openReelIndex = async (page: Page) => {
  await skipIntro(page);
  await gotoHome(page);
  await waitForReelIndexReady(page);
  const { start } = await reelIndexPin(page);
  await scrollToY(page, start);
  return { start };
};

/**
 * Poll a reader until it reports the settled state, then return that value.
 * Replaces "scroll, then sleep" for scrub-driven geometry: it returns as soon
 * as the tween catches up and fails with the last value if it never does.
 */
export const settleOn = async <T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  { timeout = 6_000, step = 50 } = {},
): Promise<T> => {
  const started = Date.now();
  let value = await read();
  while (!done(value)) {
    if (Date.now() - started > timeout) {
      throw new Error(`settleOn timed out; last value: ${JSON.stringify(value)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, step));
    value = await read();
  }
  return value;
};

/**
 * A quiet window for "nothing should happen" assertions (a leak, a replay).
 * Negative checks need real elapsed time; the other helpers cannot give it.
 */
export const quietWindow = (page: Page, ms = 400) => page.waitForTimeout(ms);
