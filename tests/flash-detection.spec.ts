import { test, expect, type Page } from '@playwright/test';
import { gotoHome, quietWindow, settleOn, scrollToY } from './harness';

/**
 * Animation Flash Detection — against the Movie Title Card Hero (ADR-0023).
 *
 * "Flash" here = the intro overlay lingering past the session intro, or the
 * Hero's server-hidden lockup leaking before the visitor scrolls down from
 * the maroon Prelude. The Hero keeps the house contract: hidden states live in
 * the server markup (wordmark, stamp, subtitle, medallion, and tagline at
 * opacity 0), and GSAP scrubs them in smoothly as the section enters.
 */

const heroState = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('[data-title-card]') as HTMLElement;
    const read = (sel: string) => {
      const el = root.querySelector<HTMLElement>(sel);
      if (!el) return { opacity: -1, transform: 'none' };
      const cs = getComputedStyle(el);
      return { opacity: parseFloat(cs.opacity), transform: cs.transform };
    };
    const video = root.querySelector<HTMLVideoElement>('video');
    const posterImg = root.querySelector<HTMLImageElement>('img[data-hero-media]');
    return {
      wordmark: read('[data-hero-wordmark]'),
      stamp: read('[data-hero-stamp]'),
      sub: read('[data-hero-sub]'),
      medallion: read('[data-hero-medallion]'),
      tagline: read('[data-hero-tagline]'),
      media: read('[data-hero-media]'),
      hasVideo: Boolean(video),
      hasStaticPoster: Boolean(posterImg),
      sectionTop: +root.getBoundingClientRect().top.toFixed(1),
      sectionHeight: root.offsetHeight,
    };
  });

const settleHero = (page: Page) =>
  page.waitForFunction(
    () => {
      const root = document.querySelector('[data-title-card]');
      if (!root) return false;
      const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-hero-reveal]'));
      return (
        nodes.length === 5 && nodes.every((el) => parseFloat(getComputedStyle(el).opacity) === 1)
      );
    },
    null,
    { timeout: 12_000 },
  );

const scrollToHero = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('[data-title-card]') as HTMLElement;
    const rawSettled = root.dataset.heroSettled ? Number(root.dataset.heroSettled) : NaN;
    const top = Number.isFinite(rawSettled)
      ? rawSettled
      : root.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top);
  });

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';

test.describe('Animation Flash Detection — movie title card hero', () => {
  test('no flash on load; the title card composes cleanly on scroll', async ({ page }) => {
    const gsapWarnings: string[] = [];
    page.on('console', (msg) => {
      if (msg.text().includes('GSAP target')) gsapWarnings.push(msg.text());
    });
    await gotoHome(page, BASE_URL);

    const introPending = await page.evaluate(() =>
      document.documentElement.classList.contains('intro-pending'),
    );
    const overlay = await page
      .locator('[data-intro-overlay]')
      .evaluate((el) => getComputedStyle(el).display);

    // At rest on Prelude, the Hero sits below the fold with its lockup hidden.
    const pre = await heroState(page);
    expect(introPending).toBe(false);
    expect(overlay).toBe('none');
    expect(pre.hasVideo).toBe(true);
    expect(pre.wordmark.opacity).toBe(0);
    expect(pre.stamp.opacity).toBe(0);
    expect(pre.sub.opacity).toBe(0);
    expect(pre.medallion.opacity).toBe(0);
    expect(pre.tagline.opacity).toBe(0);

    await scrollToHero(page);
    await settleHero(page);

    const settled = await heroState(page);
    expect(settled.wordmark.opacity).toBe(1);
    expect(settled.stamp.opacity).toBe(1);
    expect(settled.sub.opacity).toBe(1);
    expect(settled.medallion.opacity).toBe(1);
    expect(settled.tagline.opacity).toBe(1);
    const stageTop = await page.evaluate(() => {
      const stage = document.querySelector<HTMLElement>('.cinema-hero-stage');
      return stage ? +stage.getBoundingClientRect().top.toFixed(1) : -999;
    });
    expect(Math.abs(stageTop)).toBeLessThan(2);
    expect(gsapWarnings).toEqual([]);
  });

  test('opening portal frames WELCOME [aperture] TO at heroTop and parts cleanly by heroSettled', async ({
    page,
  }) => {
    await gotoHome(page, BASE_URL);

    const stops = await page.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-title-card]')!;
      const heroTop = Math.round(root.getBoundingClientRect().top + window.scrollY);
      const heroSettled = Math.round(Number(root.dataset.heroSettled));
      return { heroTop, heroSettled };
    });
    expect(stops.heroSettled).toBeGreaterThan(stops.heroTop + 200);

    // At heroTop (portal resting frame), WELCOME and TO are visible and the
    // projection screen is masked to the circular aperture.
    await scrollToY(page, stops.heroTop);
    const atPortal = await settleOn(
      () =>
        page.evaluate(() => {
          const left = document.querySelector<HTMLElement>('[data-portal-left]');
          const right = document.querySelector<HTMLElement>('[data-portal-right]');
          const clip = document.querySelector<HTMLElement>('[data-portal-clip]');
          return {
            leftOpacity: left ? parseFloat(getComputedStyle(left).opacity) : -1,
            rightOpacity: right ? parseFloat(getComputedStyle(right).opacity) : -1,
            clipPath: clip ? getComputedStyle(clip).clipPath : 'none',
          };
        }),
      (s) => s.leftOpacity > 0.9 && s.rightOpacity > 0.9 && s.clipPath.startsWith('circle('),
    );
    expect(atPortal.leftOpacity).toBeGreaterThan(0.9);
    expect(atPortal.rightOpacity).toBeGreaterThan(0.9);
    expect(atPortal.clipPath.startsWith('circle(')).toBe(true);

    // At heroSettled, WELCOME and TO have parted away and all 5 Title Card
    // lockup elements are fully settled.
    await scrollToY(page, stops.heroSettled);
    await settleHero(page);
    const atSettled = await page.evaluate(() => {
      const overlay = document.querySelector<HTMLElement>('[data-portal-overlay]');
      return {
        overlayOpacity: overlay ? parseFloat(getComputedStyle(overlay).opacity) : -1,
      };
    });
    expect(atSettled.overlayOpacity).toBeLessThan(0.05);
  });

  test('seamless flow below Prelude with no stuck cover overlap', async ({ page }) => {
    await gotoHome(page, BASE_URL);

    const geom = await page.evaluate(() => {
      const prelude = document.querySelector('#prelude') as HTMLElement;
      const hero = document.querySelector('[data-title-card]') as HTMLElement;
      const pRect = prelude.getBoundingClientRect();
      const hRect = hero.getBoundingClientRect();
      return {
        hasIntroCover: 'introCover' in document.documentElement.dataset,
        preludeBottom: +pRect.bottom.toFixed(1),
        heroTop: +hRect.top.toFixed(1),
        vh: window.innerHeight,
      };
    });

    expect(geom.hasIntroCover).toBe(false);
    expect(Math.abs(geom.heroTop - geom.preludeBottom)).toBeLessThan(2);

    // Halfway down: Prelude scrolls naturally upward as Hero enters smoothly.
    await scrollToY(page, geom.vh * 0.5);
    const mid = await settleOn(
      () =>
        page.evaluate(() => {
          const hero = document.querySelector('[data-title-card]') as HTMLElement;
          return +hero.getBoundingClientRect().top.toFixed(1);
        }),
      (top) => Math.abs(top - (geom.heroTop - geom.vh * 0.5)) < 4,
    );
    expect(Math.abs(mid - (geom.heroTop - geom.vh * 0.5))).toBeLessThan(4);
  });

  test('no double execution while idle; background scales smoothly on pass', async ({ page }) => {
    await gotoHome(page, BASE_URL);
    await scrollToHero(page);
    await settleHero(page);
    // Wait for the background scrub tween from scrollToHero to settle before measuring idle.
    await page.waitForFunction(
      () => {
        const media = document.querySelector<HTMLElement>('[data-hero-media]');
        if (!media) return false;
        const t = getComputedStyle(media).transform;
        const win = window as unknown as { __dkMediaT?: string; __dkMediaFrames?: number };
        if (win.__dkMediaT !== t) {
          win.__dkMediaT = t;
          win.__dkMediaFrames = 0;
          return false;
        }
        win.__dkMediaFrames = (win.__dkMediaFrames ?? 0) + 1;
        return win.__dkMediaFrames >= 4;
      },
      null,
      { timeout: 5_000 },
    );

    const initial = await heroState(page);
    await quietWindow(page, 1200);
    const rested = await heroState(page);

    expect(rested.wordmark.transform).toBe(initial.wordmark.transform);
    expect(rested.media.transform).toBe(initial.media.transform);
    expect(rested.wordmark.opacity).toBe(1);

    // Passing further down gently drifts the background scale.
    await page.evaluate(() => {
      const root = document.querySelector('[data-title-card]') as HTMLElement;
      const settled = root.dataset.heroSettled
        ? Number(root.dataset.heroSettled)
        : root.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, settled + window.innerHeight * 0.45);
    });
    const moved = await settleOn(
      () => heroState(page),
      (state) => state.media.transform !== initial.media.transform,
    );
    expect(moved.media.transform).not.toBe(initial.media.transform);
  });

  test('reduced motion renders static darkroom poster with no autoplaying video', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoHome(page, BASE_URL);
    await expect(page.locator('[data-title-card] img[data-hero-media]')).toBeVisible();
    await scrollToHero(page);

    const state = await heroState(page);
    expect(state.hasVideo).toBe(false);
    expect(state.hasStaticPoster).toBe(true);
    expect(state.wordmark.opacity).toBe(1);
    expect(state.stamp.opacity).toBe(1);
    expect(state.tagline.opacity).toBe(1);
  });

  test('refresh behavior check — no intro replay, hero present from first paint', async ({
    page,
  }) => {
    await gotoHome(page, BASE_URL);
    expect(await page.evaluate(() => sessionStorage.getItem('dk-intro'))).toBe('1');

    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(
      () => !document.documentElement.classList.contains('intro-pending'),
      null,
      { timeout: 5_000 },
    );

    const afterRefresh = await page.evaluate(() => ({
      introPending: document.documentElement.classList.contains('intro-pending'),
      overlayDisplay: getComputedStyle(document.querySelector('[data-intro-overlay]') as Element)
        .display,
      heroes: document.querySelectorAll('[data-title-card]').length,
      wordmarks: document.querySelectorAll('[data-hero-wordmark]').length,
      stamps: document.querySelectorAll('[data-hero-stamp]').length,
    }));

    expect(afterRefresh.introPending).toBe(false);
    expect(afterRefresh.overlayDisplay).toBe('none');
    expect(afterRefresh.heroes).toBe(1);
    expect(afterRefresh.wordmarks).toBe(1);
    expect(afterRefresh.stamps).toBe(1);
  });
});
