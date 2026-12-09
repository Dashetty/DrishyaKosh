import { test, expect, type Page } from '@playwright/test';
import { gotoHome, quietWindow, settleOn, scrollToY } from './harness';

/**
 * Animation Flash Detection — against the opening card (ADR-0017).
 *
 * "Flash" here = the intro overlay lingering past the session intro, the
 * compose timeline playing after the card has landed, or the card's
 * server-hidden states leaking before their beat. The card keeps the house
 * contract: hidden states live in the server markup (labels, wordmark and
 * tagline at opacity 0, the photo clipped, the develop wash up), and GSAP
 * only animates toward the composed card.
 *
 * The card is also the panel that rides over the intro (ADR-0018): the intro
 * pins for one viewport and the black stage covers it, so the card itself is
 * solid from the first pixel — it must never fade.
 */

const cardState = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('[data-title-card]') as HTMLElement;
    const shell = root.querySelector('[data-card-shell]') as HTMLElement;
    const wordmark = root.querySelector('[data-card-wordmark]') as HTMLElement;
    const media = root.querySelector('[data-card-media]') as HTMLElement;
    const develop = root.querySelector('[data-card-develop]') as HTMLElement;
    const photo = root.querySelector('[data-card-photo]') as HTMLElement;
    const type = root.querySelector('[data-card-type]') as HTMLElement;
    const tagline = root.querySelector('[data-card-tagline]') as HTMLElement;
    const read = (el: HTMLElement) => {
      const cs = getComputedStyle(el);
      return { opacity: parseFloat(cs.opacity), transform: cs.transform, clip: cs.clipPath };
    };
    return {
      shell: read(shell),
      wordmark: read(wordmark),
      media: read(media),
      develop: parseFloat(getComputedStyle(develop).opacity),
      photo: read(photo),
      type: read(type),
      tagline: read(tagline),
      labels: Array.from(
        root.querySelectorAll('[data-card-label]'),
      ).map((el) => parseFloat(getComputedStyle(el).opacity)),
      sectionTop: +root.getBoundingClientRect().top.toFixed(1),
      sectionHeight: root.offsetHeight,
    };
  });

/** where the two panels sit while the card rides over the intro */
const panelGeometry = (page: Page) =>
  page.evaluate(() => {
    const intro = document.querySelector('#prelude') as HTMLElement;
    const panel = intro.firstElementChild as HTMLElement;
    const stage = document
      .querySelector('[data-title-card]')!
      .firstElementChild as HTMLElement;
    return {
      introTop: +intro.getBoundingClientRect().top.toFixed(1),
      panelTop: +panel.getBoundingClientRect().top.toFixed(1),
      stageTop: +stage.getBoundingClientRect().top.toFixed(1),
      vh: window.innerHeight,
      scrollY: +window.scrollY.toFixed(1),
    };
  });

const settle = (page: Page) =>
  // The card entry is scroll-scrubbed, so it has no fixed duration. Wait on
  // the composed end state itself: the develop wash gone, the printed type in.
  // This returns the moment the scrub lands and fails with a clear timeout if
  // the timeline never composes, instead of always paying 2500ms.
  page.waitForFunction(
    () => {
      const opacity = (selector: string) => {
        const el = document.querySelector<HTMLElement>(selector);
        return el ? parseFloat(getComputedStyle(el).opacity) : -1;
      };
      const labels = Array.from(
        document.querySelectorAll<HTMLElement>('[data-card-label]'),
      ).map((el) => parseFloat(getComputedStyle(el).opacity));
      return (
        opacity('[data-card-develop]') === 0 &&
        opacity('[data-card-wordmark]') === 1 &&
        opacity('[data-card-tagline]') === 1 &&
        labels.length === 2 &&
        labels.every((value) => value === 1)
      );
    },
    null,
    { timeout: 12_000 },
  );

const intoPin = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('[data-title-card]') as HTMLElement;
    const top = root.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top);
  });

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';

test.describe('Animation Flash Detection — opening card', () => {
  test('no flash on load; the card is printed by the entry', async ({ page }) => {
    // load + the intro gate in one bounded wait (the intro takes up to 2.8s)
    await gotoHome(page, BASE_URL);

    const introPending = await page.evaluate(() =>
      document.documentElement.classList.contains('intro-pending'),
    );
    const overlay = await page
      .locator('[data-intro-overlay]')
      .evaluate((el) => getComputedStyle(el).display);

    // at the intro panel the card is still in its server-hidden compose state
    const pre = await cardState(page);
    console.log('Results while still at the intro panel:', {
      introPending,
      overlay,
      shellOpacity: pre.shell.opacity,
      wordmarkOpacity: pre.wordmark.opacity,
      labelOpacity: pre.labels,
      develop: pre.develop,
    });

    expect(introPending).toBe(false);
    expect(overlay).toBe('none');
    // the card is the covering panel: solid, never faded
    expect(pre.shell.opacity).toBe(1);
    // only what is printed on it waits its beat
    expect(pre.wordmark.opacity).toBe(0);
    expect(pre.tagline.opacity).toBe(0);
    expect(pre.labels).toEqual([0, 0]);
    expect(pre.media.clip).toBe('inset(0px 0px 100%)');
    expect(pre.develop).toBeGreaterThan(0);

    // bring the card to its pin start — the entry completes exactly here
    await intoPin(page);
    await settle(page);

    const state = await cardState(page);
    console.log('Results at the pin start:', {
      wordmarkOpacity: state.wordmark.opacity,
      mediaClip: state.media.clip,
      develop: state.develop,
    });

    expect(state.shell.opacity).toBe(1);
    expect(state.wordmark.opacity).toBe(1);
    expect(state.tagline.opacity).toBe(1);
    expect(state.labels).toEqual([1, 1]);
    expect(state.media.clip).toBe('inset(0px 0px 0%)');
    expect(state.develop).toBe(0);
    expect(state.photo.transform).toBe('matrix(1, 0, 0, 1, 0, 0)');
    expect(state.sectionTop).toBeLessThan(2);
  });

  test('the card rides over the pinned intro, then pins itself', async ({ page }) => {
    await gotoHome(page, BASE_URL);

    // at rest the intro fills the screen and the card is exactly at the fold
    const rest = await panelGeometry(page);
    expect(rest.panelTop).toBeLessThan(2);
    expect(Math.abs(rest.stageTop - rest.vh)).toBeLessThan(2);

    // half a viewport in: the intro has not moved, the stage has climbed half
    // the screen — that is the cover, not a normal scroll
    await scrollToY(page, rest.vh * 0.5);
    const half = await settleOn(
      () => panelGeometry(page),
      (g) => Math.abs(g.stageTop - rest.vh * 0.5) < 3,
    );
    console.log('At half cover:', half);
    expect(Math.abs(half.panelTop - rest.panelTop)).toBeLessThan(2);
    expect(Math.abs(half.stageTop - rest.vh * 0.5)).toBeLessThan(3);

    // a full viewport in: the card has the screen and the intro is behind it
    await scrollToY(page, rest.vh);
    const covered = await settleOn(
      () => panelGeometry(page),
      (g) => Math.abs(g.stageTop) < 2,
    );
    console.log('At full cover:', covered);
    expect(Math.abs(covered.stageTop)).toBeLessThan(2);
    // the intro panel is pinned for exactly that viewport, so it has not
    // started leaving yet — the card is over it, not chasing it
    expect(Math.abs(covered.panelTop)).toBeLessThan(2);
  });

  test('no double execution while idle; the hold drifts once', async ({ page }) => {
    await gotoHome(page, BASE_URL);
    await intoPin(page);
    await settle(page);

    const initial = await cardState(page);

    // Nothing may move while the page is idle. The hold timeline is scrubbed
    // at 0.6, so a second execution would drag the card within ~0.7s of the
    // settle above; 1500ms leaves better than 2x margin and still catches it.
    await quietWindow(page, 1500);
    const rested = await cardState(page);
    // the pin start holds still: only the hold, which has not moved yet
    expect(rested.type.transform).toBe(initial.type.transform);
    expect(rested.photo.transform).toBe(initial.photo.transform);
    expect(rested.shell.transform).toBe(initial.shell.transform);
    expect(rested.shell.opacity).toBe(1);

    // run through the pin: the type and photo drift against each other
    await page.evaluate(() => {
      const root = document.querySelector('[data-title-card]') as HTMLElement;
      const top = root.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, top + (root.offsetHeight - window.innerHeight) * 0.9);
    });
    const identity = 'matrix(1, 0, 0, 1, 0, 0)';
    const held = await settleOn(
      () => cardState(page),
      (state) =>
        state.type.transform !== identity && state.photo.transform !== identity,
    );

    console.log('Hold transforms:', { type: held.type.transform, photo: held.photo.transform });
    expect(held.type.transform).not.toBe(identity);
    expect(held.photo.transform).not.toBe(identity);
    expect(held.shell.opacity).toBe(1);
  });

  test('refresh behavior check — no intro replay, card present from first paint', async ({
    page,
  }) => {
    // The intro runs once, as a first visit does. It writes the session flag
    // itself, so the reload below is a genuine replay — no flag is forced.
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
      overlayDisplay: getComputedStyle(
        document.querySelector('[data-intro-overlay]') as Element,
      ).display,
      cards: document.querySelectorAll('[data-hero-scrub] [data-card]').length,
      photos: document.querySelectorAll('[data-hero-scrub] [data-card-photo]')
        .length,
      labels: document.querySelectorAll('[data-hero-scrub] [data-card-label]')
        .length,
    }));
    console.log('After refresh:', afterRefresh);

    expect(afterRefresh.introPending).toBe(false);
    expect(afterRefresh.overlayDisplay).toBe('none');
    expect(afterRefresh.cards).toBe(1);
    expect(afterRefresh.photos).toBe(1);
    expect(afterRefresh.labels).toBe(2);
  });
});
