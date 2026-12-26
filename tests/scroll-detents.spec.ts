import { test, expect, type Page } from '@playwright/test';
import { openReelIndex, quietWindow, reelIndexPin, scrollToY, settleOn } from './harness';

/**
 * Scroll detents and Archive boundary catch on top of Lenis.
 *
 * Verifies that:
 * 1. A big downward wheel flick from Prelude lands on the Movie Title Card Hero
 *    instead of skipping past it into the Archive.
 * 2. A downward flick from Hero lands cleanly at the top of the pinned Archive.
 * 3. Scrolling upward to DK-001 inside the Archive catches at the Archive top
 *    and requires a deliberate extra upward push to exit back to the Hero.
 * 4. Reduced motion keeps native scroll with no Lenis instance.
 */

const getPositions = (page: Page) =>
  page.evaluate(() => {
    const hero = document.querySelector<HTMLElement>('[data-title-card]')!;
    const archive = document.querySelector<HTMLElement>('#section-carousel')!;
    const rawTop = Math.round(hero.getBoundingClientRect().top + window.scrollY);
    const rawSettled = hero.dataset.heroSettled ? Number(hero.dataset.heroSettled) : NaN;
    const heroTop = Number.isFinite(rawSettled) && rawSettled >= rawTop ? Math.round(rawSettled) : rawTop;
    const archiveStart = Math.round(Number(archive.dataset.archiveStart));
    return {
      y: Math.round(window.scrollY),
      heroTop,
      archiveStart,
    };
  });

const waitForScrollTarget = (page: Page, target: number, tolerance = 8) =>
  settleOn(
    () => page.evaluate(() => Math.round(window.scrollY)),
    (y) => Math.abs(y - target) <= tolerance,
    { timeout: 6_000 },
  );

test.describe('Lenis scroll detents and Archive boundary catch', () => {
  test('a single downward flick from Prelude lands on the Hero, not past it', async ({ page }) => {
    await openReelIndex(page);
    await scrollToY(page, 0);
    await waitForScrollTarget(page, 0);

    const pos = await getPositions(page);
    await page.mouse.move(720, 450);
    await page.mouse.wheel(0, 1800);

    const landed = await waitForScrollTarget(page, pos.heroTop);
    expect(Math.abs(landed - pos.heroTop)).toBeLessThanOrEqual(8);

    // Wait out the snap lock, then flick down from Hero -> lands cleanly on Archive top.
    await quietWindow(page, 480);
    await page.mouse.wheel(0, 1400);
    const atArchive = await waitForScrollTarget(page, pos.archiveStart);
    expect(Math.abs(atArchive - pos.archiveStart)).toBeLessThanOrEqual(8);
  });

  test('Archive top catches upward overshoot and releases on a deliberate extra push', async ({
    page,
  }) => {
    await openReelIndex(page);
    const { start } = await reelIndexPin(page);
    const pos = await getPositions(page);

    // Scroll inside the Archive list first, then wheel upward past the top edge.
    await scrollToY(page, start + 260);
    await waitForScrollTarget(page, start + 260);
    await page.mouse.move(720, 450);

    // First upward flick hits the boundary catch and stops cleanly at DK-001.
    await page.mouse.wheel(0, -600);
    const cue = page.locator('[data-scroll-cue]');
    await expect(cue).toHaveAttribute('data-state', 'catch');
    await expect(cue.locator('.aperture-cue-label')).toHaveText('TITLE CARD');
    await expect(cue.locator('.aperture-cue-step')).toHaveText('1/4');
    const caught = await waitForScrollTarget(page, start);
    expect(Math.abs(caught - start)).toBeLessThanOrEqual(8);

    // Wait past the brief catch window, then apply 3 deliberate upward scrolls (390 >= 360).
    await quietWindow(page, 280);
    await page.mouse.wheel(0, -130);
    await page.mouse.wheel(0, -130);
    await page.mouse.wheel(0, -130);

    const backOnHero = await waitForScrollTarget(page, pos.heroTop);
    expect(Math.abs(backOnHero - pos.heroTop)).toBeLessThanOrEqual(8);
  });

  test('a small gentle scroll from Prelude does not yank straight to Hero', async ({ page }) => {
    await openReelIndex(page);
    await scrollToY(page, 0);
    await waitForScrollTarget(page, 0);

    const pos = await getPositions(page);
    await page.mouse.move(720, 450);
    await page.mouse.wheel(0, 120);

    await quietWindow(page, 500);
    const settledY = await page.evaluate(() => Math.round(window.scrollY));
    expect(settledY).toBeLessThan(pos.heroTop / 2);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('keeps native scrolling with no Lenis instance', async ({ page }) => {
      await openReelIndex(page);
      expect(await page.evaluate(() => document.documentElement.classList.contains('lenis'))).toBe(
        false,
      );
    });
  });
});
