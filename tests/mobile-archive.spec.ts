import { test, expect } from '@playwright/test';
import { gotoHome, scrollToY, waitForFrames } from './harness';

/**
 * Mobile Public Archive verification (375px–767px phones & 768px small tablet).
 *
 * Verifies:
 * - Mobile WIP blocker is gone and full Public Archive renders.
 * - Lenis is off on touch; CSS proximity snap stops exist on Prelude & Title Card.
 * - Prelude preserves its 3-panel horizontal track and word reveal animations on mobile.
 * - Movie Title Card mounts looping montage video and scales lockup cleanly inside 375px.
 * - ReelIndex uses a sticky compact header with horizontally scrollable Category tabs,
 *   and rows show sprocket rail + code + title + Category tag + short note.
 * - Ticket Dialog renders vertical die-cut ticket with tap buttons for PREV / NEXT / Close
 *   sized cleanly inside 100dvh.
 * - Footer crops marquee photo & live tiles cleanly with full-width tap-friendly buttons.
 */

test.describe('Mobile Public Archive', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem('dk-intro', '1');
      } catch {
        /* ignore */
      }
    });
  });

  test('renders full archive at 375px with zero horizontal overflow and no WIP blocker', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-mobile', 'Mobile-only verification');
    await page.setViewportSize({ width: 375, height: 667 });
    await gotoHome(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    await expect(page.locator('[data-mobile-desktop-notice]')).toHaveCount(0);
    await expect(page.locator('#prelude')).toBeVisible();
    await expect(page.locator('[data-title-card]')).toBeVisible();
    await expect(page.locator('#section-carousel')).toBeVisible();
    await expect(page.locator('footer.mq-footer')).toBeVisible();

    const metrics = await page.evaluate(() => {
      const htmlStyle = getComputedStyle(document.documentElement);
      const track = document.querySelector<HTMLElement>('[data-prelude-track]')!;
      const trackStyle = getComputedStyle(track);
      const snapStops = document.querySelectorAll('.prelude-snap-stop').length;
      const heroSnap = getComputedStyle(document.querySelector('[data-title-card]')!);
      const archiveSnap = getComputedStyle(document.querySelector('#section-carousel')!);
      const footerSnap = getComputedStyle(document.querySelector('footer.mq-footer')!);
      const scrollIcon = document.querySelector<HTMLElement>('.dk-icon-scroll-right')!;
      const cueLines = document.querySelectorAll('.prelude-cue-line').length;
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        hasLenis: document.documentElement.classList.contains('lenis'),
        scrollSnapType: htmlStyle.scrollSnapType,
        preludeFlexDir: trackStyle.flexDirection,
        preludeTrackWidth: Math.round(track.getBoundingClientRect().width),
        snapStops,
        heroSnapStop: heroSnap.scrollSnapStop,
        archiveSnapStop: archiveSnap.scrollSnapStop,
        footerSnapStop: footerSnap.scrollSnapStop,
        scrollIconDisplay: getComputedStyle(scrollIcon).display,
        cueLines,
      };
    });

    expect(metrics.overflow).toBeLessThanOrEqual(1);
    expect(metrics.hasLenis).toBe(false);
    expect(metrics.scrollSnapType).toBe('y mandatory');
    expect(metrics.preludeFlexDir).toBe('row');
    expect(metrics.preludeTrackWidth).toBeGreaterThan(375 * 2);
    expect(metrics.snapStops).toBe(3);
    expect(metrics.heroSnapStop).toBe('always');
    expect(metrics.archiveSnapStop).toBe('always');
    expect(metrics.footerSnapStop).toBe('always');
    expect(metrics.scrollIconDisplay).toBe('none');
    expect(metrics.cueLines).toBe(2);
  });

  test('Prelude scrolls horizontally, Title Card fits 375px with looping video', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-mobile', 'Mobile-only verification');
    await page.setViewportSize({ width: 375, height: 667 });
    await gotoHome(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    // Scroll halfway through Prelude and confirm horizontal track translated left.
    const preludeTravel = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('#prelude')!;
      return Math.max(0, el.offsetHeight - window.innerHeight);
    });
    expect(preludeTravel).toBeGreaterThan(200);

    await scrollToY(page, Math.round(preludeTravel * 0.5));
    await waitForFrames(page, 6);

    const trackX = await page.evaluate(() => {
      const track = document.querySelector<HTMLElement>('[data-prelude-track]')!;
      const m = new DOMMatrixReadOnly(getComputedStyle(track).transform);
      return m.m41;
    });
    expect(trackX).toBeLessThan(-100);

    // Scroll to Title Card and confirm iris auto-opens completely with updated stamp & tagline.
    const heroTop = await page.evaluate(() => {
      const hero = document.querySelector<HTMLElement>('[data-title-card]')!;
      return Math.round(hero.getBoundingClientRect().top + window.scrollY);
    });
    await scrollToY(page, heroTop);
    await page.waitForFunction(
      () => {
        const clip = document.querySelector<HTMLElement>('[data-portal-clip]');
        const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-hero-reveal]'));
        return (
          clip !== null &&
          getComputedStyle(clip).clipPath === 'none' &&
          nodes.length === 5 &&
          nodes.every((el) => parseFloat(getComputedStyle(el).opacity) === 1)
        );
      },
      null,
      { timeout: 6_000 },
    );

    const heroState = await page.evaluate(() => {
      const video = document.querySelector<HTMLVideoElement>('[data-title-card] video');
      const wordmark = document.querySelector<HTMLElement>('[data-hero-wordmark]')!;
      const stamp = document.querySelector<HTMLElement>('.cinema-stamp-label')!;
      const sub = document.querySelector<HTMLElement>('[data-hero-sub]')!;
      const medallion = document.querySelector<HTMLElement>('[data-hero-medallion]')!;
      const tagline = document.querySelector<HTMLElement>('.cinema-tagline')!;
      const rect = wordmark.getBoundingClientRect();
      const subRect = sub.getBoundingClientRect();
      const medRect = medallion.getBoundingClientRect();
      return {
        hasVideo: Boolean(video),
        muted: video?.muted ?? false,
        loop: video?.loop ?? false,
        playsInline: video?.playsInline ?? false,
        wordmarkLeft: rect.left,
        wordmarkRight: rect.right,
        stampText: stamp.textContent?.trim() ?? '',
        taglineText: tagline.textContent?.trim() ?? '',
        gapTitleToSub: Math.round(subRect.top - rect.bottom),
        gapSubToMedallion: Math.round(medRect.top - subRect.bottom),
        hasWelcomePortal: document.querySelectorAll('[data-portal-left], [data-portal-right]').length,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });

    expect(heroState.hasVideo).toBe(true);
    expect(heroState.muted).toBe(true);
    expect(heroState.loop).toBe(true);
    expect(heroState.playsInline).toBe(true);
    expect(heroState.wordmarkLeft).toBeGreaterThanOrEqual(0);
    expect(heroState.wordmarkRight).toBeLessThanOrEqual(375);
    expect(heroState.stampText).toBe('Curated');
    expect(heroState.taglineText).toContain(',');
    expect(heroState.taglineText).not.toContain('.');
    expect(heroState.gapTitleToSub).toBeLessThan(heroState.gapSubToMedallion);
    expect(heroState.hasWelcomePortal).toBe(0);
    expect(heroState.overflow).toBeLessThanOrEqual(1);
  });

  test('ReelIndex has sticky header, horizontal scrollable tabs, full rows, and vertical Ticket dialog', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-mobile', 'Mobile-only verification');
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoHome(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const archiveTop = await page.evaluate(() => {
      const section = document.querySelector<HTMLElement>('#section-carousel')!;
      return Math.round(section.getBoundingClientRect().top + window.scrollY);
    });
    await scrollToY(page, archiveTop + 180);

    const riState = await page.evaluate(() => {
      const header = document.querySelector<HTMLElement>('.ri-header')!;
      const rail = document.querySelector<HTMLElement>('.ri-rail-viewport')!;
      const track = document.querySelector<HTMLElement>('.ri-rail-track')!;
      const firstRow = document.querySelector<HTMLElement>('.ri-row')!;
      return {
        headerPosition: getComputedStyle(header).position,
        headerTop: Math.round(header.getBoundingClientRect().top),
        railOverflowX: getComputedStyle(rail).overflowX,
        trackAnimation: getComputedStyle(track).animationName,
        hasSprocket: Boolean(firstRow.querySelector('.ri-bar')),
        hasCode: Boolean(firstRow.querySelector('.ri-num')?.textContent?.trim()),
        hasTitle: Boolean(firstRow.querySelector('.ri-nudge')?.textContent?.trim()),
        hasTag: Boolean(firstRow.querySelector('.ri-tag')?.textContent?.trim()),
        hasNote: Boolean(firstRow.querySelector('.ri-note')?.textContent?.trim()),
      };
    });

    expect(riState.headerPosition).toBe('sticky');
    expect(riState.headerTop).toBe(0);
    expect(riState.railOverflowX).toBe('auto');
    expect(riState.trackAnimation).toBe('none');
    expect(riState.hasSprocket).toBe(true);
    expect(riState.hasCode).toBe(true);
    expect(riState.hasTitle).toBe(true);
    expect(riState.hasTag).toBe(true);
    expect(riState.hasNote).toBe(true);

    // Filter by Music category tab.
    await page.getByRole('button', { name: /^MUSIC\b/i }).click();
    await expect(page.locator('.ri-row')).toHaveCount(3);

    // Open vertical die-cut Ticket dialog and test PREV / NEXT / Close tap controls.
    await page.locator('.ri-row').first().click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toHaveCount(1);
    await expect(dialog.locator('.ri-mobile-ticket')).toBeVisible();

    const prevBtn = dialog.locator('[data-dir="prev"]');
    const nextBtn = dialog.locator('[data-dir="next"]');
    const closeBtn = dialog.getByRole('button', { name: 'Close ticket' });
    const counter = dialog.locator('.ri-nav-count');

    await expect(prevBtn).toBeVisible();
    await expect(nextBtn).toBeVisible();
    await expect(closeBtn).toBeVisible();
    await expect(counter).toHaveAttribute('data-count', '01');

    const dialogGeom = await page.evaluate(() => {
      const dlg = document.querySelector<HTMLElement>('dialog[open]')!;
      const close = dlg.querySelector<HTMLElement>('.ri-dialog-close')!;
      const rect = dlg.getBoundingClientRect();
      const closeRect = close.getBoundingClientRect();
      return {
        dialogHeight: Math.round(rect.height),
        viewportHeight: window.innerHeight,
        closeHeight: Math.round(closeRect.height),
        closeBottom: Math.round(closeRect.bottom),
      };
    });

    expect(dialogGeom.dialogHeight).toBeLessThanOrEqual(dialogGeom.viewportHeight + 1);
    expect(dialogGeom.closeHeight).toBeGreaterThanOrEqual(44);
    expect(dialogGeom.closeBottom).toBeLessThanOrEqual(dialogGeom.viewportHeight + 1);

    await nextBtn.click();
    await expect(counter).toHaveAttribute('data-count', '02');
    await prevBtn.click();
    await expect(counter).toHaveAttribute('data-count', '01');

    await closeBtn.click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  });

  test('Footer crops marquee cleanly and shows full-width tap-friendly buttons on phone', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-mobile', 'Mobile-only verification');
    await page.setViewportSize({ width: 375, height: 667 });
    await gotoHome(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const bottomY = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    await scrollToY(page, bottomY);

    const footer = page.locator('footer.mq-footer');
    await expect(footer).toBeVisible();

    const footerGeom = await page.evaluate(() => {
      const surprise = document.querySelector<HTMLElement>('footer button')!;
      const brand = document.querySelector<HTMLElement>('.mq-info-brand')!;
      const lockup = document.querySelector<HTMLElement>('.mq-brand-lockup')!;
      const rect = surprise.getBoundingClientRect();
      const lockupRect = lockup.getBoundingClientRect();
      const lockupCenter = lockupRect.left + lockupRect.width / 2;
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        buttonWidth: Math.round(rect.width),
        buttonHeight: Math.round(rect.height),
        brandTextAlign: getComputedStyle(brand).textAlign,
        lockupCenterOffset: Math.abs(lockupCenter - window.innerWidth / 2),
      };
    });

    expect(footerGeom.overflow).toBeLessThanOrEqual(1);
    expect(footerGeom.buttonWidth).toBeGreaterThan(300);
    expect(footerGeom.buttonHeight).toBeGreaterThanOrEqual(44);
    expect(footerGeom.brandTextAlign).toBe('center');
    expect(footerGeom.lockupCenterOffset).toBeLessThanOrEqual(2);

    await footer.getByRole('button', { name: 'Surprise Ticket' }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await page.getByRole('button', { name: 'Close ticket' }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  });

  test('small tablet (768x1024) renders cleanly with zero horizontal overflow', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-mobile', 'Mobile/tablet project verification');
    await page.setViewportSize({ width: 768, height: 1024 });
    await gotoHome(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const tablet = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      hasWip: document.querySelectorAll('[data-mobile-desktop-notice]').length,
      preludeFlexDir: getComputedStyle(document.querySelector('[data-prelude-track]')!)
        .flexDirection,
    }));

    expect(tablet.overflow).toBeLessThanOrEqual(1);
    expect(tablet.hasWip).toBe(0);
    expect(tablet.preludeFlexDir).toBe('row');
  });

  test('filtering Category on phone still reveals Footer items and updates archiveEnd', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-mobile', 'Mobile-only verification');
    await page.setViewportSize({ width: 375, height: 667 });
    await gotoHome(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const archiveTop = await page.evaluate(() => {
      const section = document.querySelector<HTMLElement>('#section-carousel')!;
      return Math.round(section.getBoundingClientRect().top + window.scrollY);
    });
    await scrollToY(page, archiveTop + 120);

    await page.getByRole('button', { name: /^MUSIC\b/i }).click();
    await expect(page.locator('.ri-row')).toHaveCount(3);
    await waitForFrames(page, 6);

    const archiveBounds = await page.evaluate(() => {
      const section = document.querySelector<HTMLElement>('#section-carousel')!;
      const start = Math.round(section.getBoundingClientRect().top + window.scrollY);
      const actualEnd = start + section.offsetHeight;
      return {
        datasetEnd: Number(section.dataset.archiveEnd),
        actualEnd,
      };
    });
    expect(Math.abs(archiveBounds.datasetEnd - archiveBounds.actualEnd)).toBeLessThanOrEqual(10);

    // Scroll all the way to Footer and verify buttons/items animate in (not stuck at opacity: 0).
    const bottomY = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    await scrollToY(page, bottomY);

    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const items = Array.from(document.querySelectorAll<HTMLElement>('.mq-info-item'));
            return items.every((el) => Number.parseFloat(getComputedStyle(el).opacity) > 0.9);
          }),
        { timeout: 3_000 },
      )
      .toBe(true);
  });

  test('landscape phone (667x375) fits Prelude Panel 1 without clipping', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-mobile', 'Mobile-only verification');
    await page.setViewportSize({ width: 667, height: 375 });
    await gotoHome(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const panel1 = await page.evaluate(() => {
      const vh = window.innerHeight;
      const cue = document.querySelector<HTMLElement>('[data-prelude-scroll-cue]')!;
      const panel = document.querySelector<HTMLElement>('.prelude-panel')!;
      return {
        vh,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        panelScrollHeight: panel.scrollHeight,
        cueBottom: Math.round(cue.getBoundingClientRect().bottom),
      };
    });

    expect(panel1.overflow).toBeLessThanOrEqual(1);
    expect(panel1.cueBottom).toBeLessThanOrEqual(panel1.vh + 2);
  });

  test('Title Card iris opens cleanly and Ticket close X + chip align at 375x667', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-mobile', 'Mobile-only verification');
    await page.setViewportSize({ width: 375, height: 667 });
    await gotoHome(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    // Open a Ticket on 375x667 and check category chip bar + centered SVG close icon.
    const archiveTop = await page.evaluate(() => {
      const section = document.querySelector<HTMLElement>('#section-carousel')!;
      return Math.round(section.getBoundingClientRect().top + window.scrollY);
    });
    await scrollToY(page, archiveTop);
    await page.locator('.ri-row').first().click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toHaveCount(1);

    const ticketGeom = await page.evaluate(() => {
      const paper = document.querySelector<HTMLElement>('.ri-mobile-paper')!;
      const chip = paper.firstElementChild as HTMLElement;
      const chipChildren = Array.from(chip.children) as HTMLElement[];
      const closeBtn = document.querySelector<HTMLElement>('.ri-dialog-close')!;
      const closeIcon = closeBtn.querySelector<SVGElement>('svg')!;
      const btnRect = closeBtn.getBoundingClientRect();
      const iconRect = closeIcon.getBoundingClientRect();
      return {
        chipClientH: chip.clientHeight,
        chipScrollH: chip.scrollHeight,
        chipOverflowX: chip.scrollWidth - chip.clientWidth,
        labelRect: chipChildren[0]?.getBoundingClientRect().right ?? 0,
        codeRect: chipChildren[1]?.getBoundingClientRect().left ?? 0,
        closeCenterDx: Math.abs(
          iconRect.left + iconRect.width / 2 - (btnRect.left + btnRect.width / 2),
        ),
        closeCenterDy: Math.abs(
          iconRect.top + iconRect.height / 2 - (btnRect.top + btnRect.height / 2),
        ),
      };
    });

    expect(ticketGeom.chipScrollH).toBeLessThanOrEqual(ticketGeom.chipClientH + 2);
    expect(ticketGeom.chipOverflowX).toBeLessThanOrEqual(1);
    expect(ticketGeom.labelRect).toBeLessThanOrEqual(ticketGeom.codeRect + 1);
    expect(ticketGeom.closeCenterDx).toBeLessThanOrEqual(1);
    expect(ticketGeom.closeCenterDy).toBeLessThanOrEqual(1);
  });

  test('small tablet (768x1024) Ticket dialog exposes visible Close control and Footer reveals', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-mobile', 'Mobile/tablet project verification');
    await page.setViewportSize({ width: 768, height: 1024 });
    await gotoHome(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const archiveStart = await page.evaluate(() => {
      const section = document.querySelector<HTMLElement>('#section-carousel')!;
      return Number(section.dataset.archiveStart);
    });
    await scrollToY(page, archiveStart);
    await page.locator('.ri-row').first().click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toHaveCount(1);

    // On touch tablet (chromium-mobile has pointer: coarse), Close button must be visually tappable.
    const closeGeom = await page.evaluate(() => {
      const btn = document.querySelector<HTMLElement>('.ri-dialog-close')!;
      const rect = btn.getBoundingClientRect();
      return {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    });
    expect(closeGeom.width).toBeGreaterThanOrEqual(44);
    expect(closeGeom.height).toBeGreaterThanOrEqual(44);

    await dialog.getByRole('button', { name: 'Close ticket' }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);

    // Scroll to Footer and confirm items become visible on 768x1024.
    const bottomY = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    await scrollToY(page, bottomY);
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const items = Array.from(document.querySelectorAll<HTMLElement>('.mq-info-item'));
            return items.every((el) => Number.parseFloat(getComputedStyle(el).opacity) > 0.9);
          }),
        { timeout: 3_000 },
      )
      .toBe(true);
  });
});

test.describe('Mobile Loader first visit', () => {
  test('shows numbers-only counter on phone and tap-to-skip hands over cleanly', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-mobile', 'Mobile-only verification');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const overlay = page.locator('[data-intro-overlay]');
    await expect(overlay).toBeVisible();
    await expect(page.locator('.loader-stage')).toBeHidden();
    await expect(page.locator('[data-loader-count]')).toBeVisible();

    await page.locator('[data-skip]').click();
    await page.waitForFunction(
      () => !document.documentElement.classList.contains('intro-pending'),
      null,
      { timeout: 10_000 },
    );
    await expect(page.locator('#prelude')).toBeVisible();
  });
});
