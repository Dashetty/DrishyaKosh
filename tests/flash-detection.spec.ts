import { test, expect, type Page } from '@playwright/test';

/**
 * Animation Flash Detection — against the Title Plate (ACT I), the Swiss
 * poster that replaced the Theater card (ADR-0015).
 *
 * "Flash" here = the intro overlay lingering past the session intro, the
 * compose timeline double-running (blocks moving while the scroll is idle),
 * or the plate's server-hidden states leaking before their beat. The plate
 * keeps the old contract: hidden states live in the server markup, GSAP
 * only ever animates to visible.
 */

/** the composed blocks' settled transform/opacity + the sheet's position */
const plateState = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('[data-hero-scrub]') as HTMLElement;
    const blocks = Array.from(
      root.querySelectorAll<HTMLElement>('[data-plate]'),
    ).map((el) => ({
      id: el.dataset.plate,
      opacity: parseFloat(getComputedStyle(el).opacity),
      transform: getComputedStyle(el).transform,
    }));
    const sheet = root.querySelector('.plate-sheet') as HTMLElement;
    const matrix = new DOMMatrixReadOnly(getComputedStyle(sheet).transform);
    return { blocks, sheetY: matrix.m42 };
  });

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';

test.describe('Animation Flash Detection — Title Plate', () => {
  test('no flash on initial load; the compose plays in view', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    // the intro alone takes ~2.2s; settle past the intro handoff
    await page.waitForTimeout(5500);

    const hasIntroPendingNow = await page.evaluate(() =>
      document.documentElement.classList.contains('intro-pending'),
    );
    const loadingScreenVisible = await page
      .locator('[data-intro-overlay]')
      .isVisible()
      .catch(() => false);

    // the plate is scroll-composed, not time-composed: at the Prelude the
    // pin has not started, so every movable block is still in its hidden
    // server state (only the giant D ground is always there)
    const preState = await plateState(page);
    console.log('Results while still at the Prelude:');
    console.log('  - intro-pending present:', hasIntroPendingNow);
    console.log(
      '  - blocks still hidden:',
      preState.blocks.filter((b) => b.id !== 'd').every((b) => b.opacity < 1),
    );
    preState.blocks
      .filter((b) => b.id !== 'd')
      .forEach((b) => expect(b.opacity).toBeLessThan(1));

    // bring the plate on screen and past its compose phase (0 → 0.72 of the
    // pin's travel) so the arrival is fully in view
    await page.evaluate(() => {
      const root = document.querySelector('[data-hero-scrub]') as HTMLElement;
      const top = root.getBoundingClientRect().top + window.scrollY;
      const travel = root.offsetHeight - window.innerHeight;
      window.scrollTo(0, top + travel * 0.82);
    });
    await page.waitForTimeout(2500); // scrub 0.55 + Lenis settle

    const state = await plateState(page);
    console.log('Results after scrolling the plate into view:');
    console.log('  - blocks settled:', state.blocks.every((b) => b.opacity === 1));
    console.log('  - sheet offset:', state.sheetY);

    await page.screenshot({ path: 'screenshots/20-flash-test.png', fullPage: false });

    expect(hasIntroPendingNow).toBe(false);
    expect(loadingScreenVisible).toBe(false);
    // the compose is complete — every block landed at full opacity
    expect(state.blocks.length).toBe(8);
    state.blocks.forEach((b) => expect(b.opacity).toBe(1));
    // the sheet stays put — there is no lift to a blank stage any more
    expect(Math.abs(state.sheetY)).toBeLessThan(2);
  });

  test('no double execution while idle; the plate holds to the seam', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    // settle past the compose before the idle check
    await page.evaluate(() => {
      const root = document.querySelector('[data-hero-scrub]') as HTMLElement;
      const top = root.getBoundingClientRect().top + window.scrollY;
      const travel = root.offsetHeight - window.innerHeight;
      window.scrollTo(0, top + travel * 0.82);
    });
    await page.waitForTimeout(2500);

    const initial = await plateState(page);

    // idle: the plate has no CSS drift of its own, so the blocks' transforms
    // and the sheet's offset must hold exactly while the scroll is still
    await page.waitForTimeout(3000);
    const rested = await plateState(page);
    rested.blocks.forEach((b, i) => {
      expect(b.transform).toBe(initial.blocks[i].transform);
      expect(b.opacity).toBe(1);
    });
    expect(rested.sheetY).toBe(initial.sheetY);

    // scroll through the pin's range, then settle (scrub 0.55 catch-up)
    await page.evaluate(() => {
      const root = document.querySelector('[data-hero-scrub]') as HTMLElement;
      const top = root.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, top + root.offsetHeight - window.innerHeight);
    });
    await page.waitForTimeout(3000);

    // final state: no lift ever runs — the composed plate stays in place,
    // then the section scrolls away straight onto the Archive
    const finalState = await plateState(page);
    console.log('Final sheet offset:', finalState.sheetY);
    expect(Math.abs(finalState.sheetY)).toBeLessThan(2);
    expect(finalState.blocks.every((b) => b.opacity === 1)).toBe(true);
  });

  test('refresh behavior check — no intro replay, plate present from first paint', async ({
    page,
  }) => {
    // First visit — intro plays and marks the session
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    await page.evaluate(() => {
      sessionStorage.setItem('dk-intro', '1');
    });

    // Refresh — the inline pre-paint script skips the intro this time
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    const afterRefresh = await page.evaluate(() => ({
      introPending: document.documentElement.classList.contains('intro-pending'),
      overlayDisplay: getComputedStyle(
        document.querySelector('[data-intro-overlay]') as Element,
      ).display,
      plateBlocks: document.querySelectorAll('[data-hero-scrub] [data-plate]')
        .length,
      sheet: document.querySelectorAll('[data-hero-scrub] .plate-sheet').length,
    }));
    console.log('After refresh:', afterRefresh);

    await page.screenshot({ path: 'screenshots/31-refresh-check.png', fullPage: false });

    // no intro replay (no flash), the plate is in the markup from SSR
    expect(afterRefresh.introPending).toBe(false);
    expect(afterRefresh.overlayDisplay).toBe('none');
    expect(afterRefresh.plateBlocks).toBe(8);
    expect(afterRefresh.sheet).toBe(1);
  });
});
