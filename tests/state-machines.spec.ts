import { expect, test } from '@playwright/test';
import {
  gotoHome,
  openReelIndex,
  quietWindow,
  reelIndexPin,
  scrollToY,
  waitForFrames,
  waitForReelIndexReady,
} from './harness';

test.describe('State machine invariants & interactive contracts', () => {
  test('LoadingScreen skip via Escape sets dk-intro, prevents replay, and gates skip link behind inert', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'load' });

    // During intro, #page-content is inert so Tab cannot reach the skip link inside it.
    await expect(page.locator('html.intro-pending')).toHaveCount(1);
    await expect(page.locator('#page-content')).toHaveAttribute('inert', '');

    await page.keyboard.press('Tab');
    const focusedDuringIntro = await page.evaluate(() => ({
      isSkipIntroBtn: document.activeElement?.hasAttribute('data-skip') ?? false,
      href: document.activeElement?.getAttribute('href') ?? null,
    }));
    expect(focusedDuringIntro.href).not.toBe('#section-carousel');
    expect(focusedDuringIntro.isSkipIntroBtn).toBe(true);

    // Pressing Escape skips the intro immediately and clears inert.
    await page.keyboard.press('Escape');
    await page.waitForFunction(
      () => !document.documentElement.classList.contains('intro-pending'),
      null,
      { timeout: 5_000 },
    );
    await expect(page.locator('#page-content')).not.toHaveAttribute('inert', '');
    expect(await page.evaluate(() => sessionStorage.getItem('dk-intro'))).toBe('1');

    // Now the skip-to-archive link is the first tab stop inside #page-content.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Tab');
    const skipLink = page.locator('a[href="#section-carousel"]');
    await expect(skipLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#section-carousel')).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    // Reloading in the same session does not replay the intro.
    await page.goto('/', { waitUntil: 'load' });
    expect(
      await page.evaluate(() => document.documentElement.classList.contains('intro-pending')),
    ).toBe(false);
    await expect(page.locator('#page-content')).not.toHaveAttribute('inert', '');
  });

  test('Cursor maintains interactive scale across nested spans inside a single .ri-row', async ({
    page,
  }) => {
    await openReelIndex(page);
    const isFinePointer = await page.evaluate(
      () => window.matchMedia('(pointer: fine)').matches && document.documentElement.dataset.cursor === 'fine',
    );
    if (!isFinePointer) {
      expect(
        await page.evaluate(() => document.documentElement.dataset.cursor ?? null),
      ).toBeNull();
      return;
    }

    const readRingScale = () =>
      page.evaluate(() => {
        const ring = document.querySelector<HTMLElement>('.aperture-ring');
        if (!ring) return 1;
        const m = new DOMMatrixReadOnly(getComputedStyle(ring).transform);
        return Math.hypot(m.a, m.b);
      });

    const targets = await page.evaluate(() => {
      const firstRow = document.querySelector('.ri-row')!;
      const box = (sel: string) => {
        const r = firstRow.querySelector(sel)!.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      };
      const hint = document.querySelector('.ri-hint')!.getBoundingClientRect();
      return {
        num: box('.ri-num'),
        title: box('.ri-nudge'),
        creator: box('.ri-creator'),
        note: box('.ri-note'),
        outside: { x: hint.left + hint.width / 2, y: hint.top + hint.height / 2 },
      };
    });

    await page.mouse.move(targets.num.x, targets.num.y);
    await expect.poll(readRingScale).toBeLessThan(0.7);

    const moveAndAssertHover = async (pt: { x: number; y: number }) => {
      await page.mouse.move(pt.x, pt.y, { steps: 4 });
      await waitForFrames(page, 4);
      expect(await readRingScale()).toBeLessThan(0.75);
    };

    // Move across nested child spans of the same row; scale must never bounce back to 1.
    await moveAndAssertHover(targets.title);
    await moveAndAssertHover(targets.creator);
    await moveAndAssertHover(targets.note);

    // Leaving the row restores default scale (~1).
    await page.mouse.move(targets.outside.x, targets.outside.y);
    await expect.poll(readRingScale).toBeGreaterThan(0.9);
  });

  test('Prelude curtain Archive button reaches #section-carousel with idle curtain', async ({
    page,
  }) => {
    await page.addInitScript(() => sessionStorage.setItem('dk-intro', '1'));
    await gotoHome(page);
    await waitForReelIndexReady(page);
    const { start } = await reelIndexPin(page);

    const archiveBtn = page.locator('#prelude').getByRole('button', { name: /Archive/i });
    await expect(archiveBtn).toBeVisible();
    await expect
      .poll(() =>
        archiveBtn.evaluate((el) => Number.parseFloat(getComputedStyle(el).opacity)),
      )
      .toBeGreaterThan(0.95);

    await archiveBtn.click();
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBeGreaterThanOrEqual(
      start - 2,
    );
    await expect(page.locator('[data-archive-curtain]')).toHaveAttribute(
      'data-archive-curtain',
      'idle',
    );
  });

  test('Footer toggles data-footer-visible and pauses marquee animations offscreen and under projector-hold', async ({
    page,
  }) => {
    await openReelIndex(page);
    const footer = page.locator('footer.mq-footer');
    const playState = () =>
      footer
        .locator('.mq-bulb-breath')
        .evaluate((el) => getComputedStyle(el).animationPlayState);

    await expect(footer).toHaveAttribute('data-footer-visible', '0');
    expect(await playState()).toBe('paused');

    const bottomY = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    await scrollToY(page, bottomY);
    await expect(footer).toHaveAttribute('data-footer-visible', '1');

    const reduced = await page.evaluate(
      () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    if (!reduced) {
      await expect.poll(playState).toBe('running');
    }

    await page.getByRole('button', { name: 'Surprise Ticket' }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await expect.poll(playState).toBe('paused');

    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    if (!reduced) {
      await expect.poll(playState).toBe('running');
    }
  });

  test('TicketDialog survives rapid step + Escape + immediate reopen and closes via keyboard Close button', async ({
    page,
  }) => {
    await openReelIndex(page);
    await page.locator('.ri-row').first().click();

    const dialog = page.locator('dialog[open]');
    await expect(dialog).toHaveCount(1);
    await expect(dialog.locator('.ri-nav-count')).toHaveAttribute('data-count', '01');

    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(dialog.locator('.ri-nav-count')).toHaveAttribute('data-count', '03');

    // Close and immediately reopen within the 260ms exit window: stale close timer must not clear it.
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('dk:surprise-ticket')));
    await expect(dialog).toHaveCount(1);
    await quietWindow(page, 400);
    await expect(dialog).toHaveCount(1);

    // End-of-dialog sr-only Close ticket button reveals on keyboard focus and closes on Enter.
    const nextBtn = dialog.locator('[data-dir="next"]');
    await nextBtn.focus();
    await page.keyboard.press('Tab');
    const closeBtn = dialog.getByRole('button', { name: 'Close ticket' });
    await expect(closeBtn).toBeFocused();
    await expect(closeBtn).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  });

  test('/studio interactive controls expose visible focus indicators', async ({ page }) => {
    await page.goto('/studio', { waitUntil: 'load' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const hasPassphrase = (await page.locator('#studio-passphrase').count()) > 0;
    const target = hasPassphrase
      ? page.locator('#studio-passphrase')
      : page.getByRole('link', { name: /Back to Archive/i });

    await expect(target).toBeVisible();
    // Click outside the card to reset sequential Tab order to the top of the document.
    await page.mouse.click(5, 5);
    await page.keyboard.press('Tab');

    await expect(target).toBeFocused();

    const focusStyle = await target.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        focusVisible: el.matches(':focus-visible'),
        boxShadow: cs.boxShadow,
        outlineStyle: cs.outlineStyle,
        outlineWidth: Number.parseFloat(cs.outlineWidth) || 0,
      };
    });
    expect(focusStyle.focusVisible).toBe(true);
    expect(
      focusStyle.boxShadow !== 'none' ||
        (focusStyle.outlineStyle !== 'none' && focusStyle.outlineWidth > 0),
    ).toBe(true);
  });
});
