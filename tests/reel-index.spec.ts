import { test, expect, type Page } from '@playwright/test';
import { openReelIndex, reelIndexPin, scrollToY } from './harness';

/**
 * ReelIndex — pinned Archive sheet.
 *
 * - The section pins, header holds, and only the list translates.
 * - The mark is centred and each Reel gets one tall perforated row.
 * - Filter tabs narrow the list, reset the pin to its start and update the hint.
 * - Hover peeks a graded thumbnail and widens the full-height spine.
 * - Rows blur in the bottom of the list viewport and sharpen on scroll up.
 * - Reduced motion keeps the pin but leaves every row sharp.
 */

const rowBlur = (page: Page, index: number) =>
  page.evaluate(
    (i) =>
      Number.parseFloat(
        getComputedStyle(document.querySelectorAll('[data-ri-content]')[i]).getPropertyValue(
          '--ri-blur',
        ),
      ),
    index,
  );

test.describe('ReelIndex', () => {
  test('the mark is centred and every row shares one grid', async ({ page }) => {
    await openReelIndex(page);

    const geometry = await page.evaluate(() => {
      const mark = document.querySelector('.ri-mark')!.getBoundingClientRect();
      const rows = [...document.querySelectorAll<HTMLElement>('.ri-row')];
      const sharpNotes = rows
        .filter(
          (r) =>
            Number.parseFloat(
              getComputedStyle(r.querySelector('[data-ri-content]')!).getPropertyValue('--ri-blur'),
            ) === 0,
        )
        .map((r) => r.querySelector<HTMLElement>('.ri-note')!);
      const longTag = document.querySelectorAll<HTMLElement>('.ri-tag')[10];
      return {
        marks: document.querySelectorAll('.reel-mark').length,
        markCentre: Math.round(mark.left + mark.width / 2),
        viewportCentre: Math.round(window.innerWidth / 2),
        rows: rows.length,
        height: Math.round(rows[0].getBoundingClientRect().height),
        dashed: rows.map((r) => getComputedStyle(r).borderBottomStyle),
        titleWidths: [...document.querySelectorAll<HTMLElement>('.ri-nudge')].map((t) =>
          Math.round(t.getBoundingClientRect().width),
        ),
        creatorWidths: [...document.querySelectorAll<HTMLElement>('.ri-creator')].map((c) =>
          Math.round(c.getBoundingClientRect().width),
        ),
        sharpNoteCount: sharpNotes.length,
        sharpNoteXs: [
          ...new Set(sharpNotes.map((n) => Math.round(n.getBoundingClientRect().left))),
        ],
        tagText: longTag.textContent!.trim(),
        tagLines: Math.round(
          longTag.getBoundingClientRect().height / parseFloat(getComputedStyle(longTag).lineHeight),
        ),
        first: rows[0].textContent!.replace(/\s+/g, ' ').trim(),
        last: rows[rows.length - 1].textContent!.replace(/\s+/g, ' ').trim(),
      };
    });

    expect(geometry.marks).toBe(1);
    expect(Math.abs(geometry.markCentre - geometry.viewportCentre)).toBeLessThanOrEqual(1);
    expect(geometry.rows).toBe(12);
    expect(Math.abs(geometry.height - 92)).toBeLessThanOrEqual(2);
    expect(geometry.dashed.every((d) => d === 'dashed')).toBe(true);
    expect(geometry.titleWidths.every((w) => w > 0)).toBe(true);
    expect(geometry.creatorWidths.every((w) => w > 0)).toBe(true);
    await expect(page.locator('.ri-row').first()).toHaveAccessibleName(
      /Open ticket for .*Helvetica.*Gary Hustwit/i,
    );
    expect(geometry.sharpNoteCount).toBeGreaterThanOrEqual(4);
    expect(geometry.sharpNoteXs).toHaveLength(1);
    expect(geometry.tagText).toBe('04 SHORT FILMS');
    expect(geometry.tagLines).toBe(1);
    await expect(page.locator('.ri-hint')).toHaveText(/\b12\s+reels\b/i);
    await expect(page.locator('.ri-hint')).toHaveCSS('font-variant-numeric', 'tabular-nums');
    expect(geometry.first).toContain('DK-001');
    expect(geometry.first).toContain('Helvetica');
    expect(geometry.first).toContain('01 DESIGN');
    expect(geometry.first).not.toContain('2007');
    expect(geometry.first).not.toContain('2:19');
    expect(geometry.last).toContain('“Got any hobbies?”');
  });

  test('the header pins, the list moves, then the page hands off', async ({ page }) => {
    await openReelIndex(page);
    const { start, end } = await reelIndexPin(page);
    const sectionTop = await page.evaluate(() => {
      const s = document.querySelector('#section-carousel') as HTMLElement;
      return Math.round(s.getBoundingClientRect().top + window.scrollY);
    });
    expect(start).toBe(sectionTop);
    expect(end).toBeGreaterThan(start);

    await scrollToY(page, start + 200);
    const pinned = await page.evaluate(() => ({
      headerTop: Math.round(document.querySelector('.ri-header')!.getBoundingClientRect().top),
      listY: getComputedStyle(document.querySelector('.ri-list')!).transform,
    }));
    expect(pinned.headerTop).toBe(0);
    expect(pinned.listY).not.toBe('none');
    expect(pinned.listY).not.toContain(', 0)');

    await scrollToY(page, end + 400);
    const handedOff = await page.evaluate(() =>
      Math.round(document.querySelector('.ri-header')!.getBoundingClientRect().top),
    );
    expect(handedOff).toBeLessThan(0);
  });

  test('filter tabs narrow the list and reset the pin', async ({ page }) => {
    await openReelIndex(page);
    const { start } = await reelIndexPin(page);
    await scrollToY(page, start + 200);

    await page.getByRole('button', { name: /^MUSIC\b/i }).click();
    await expect(page.locator('.ri-row')).toHaveCount(3);
    await expect(page).toHaveURL(/\?category=category-02$/);
    await expect(page.getByRole('button', { name: /^MUSIC\b/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator('.ri-hint')).toHaveText(/\b3\s+reels\b/i);
    expect(
      await page.evaluate(
        () =>
          [...document.querySelectorAll('.ri-nudge')].every(
            (el) => el.getBoundingClientRect().width > 0,
          ) &&
          [...document.querySelectorAll('.ri-creator')].every(
            (el) => el.getBoundingClientRect().width > 0,
          ),
      ),
    ).toBe(true);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(start);
    const short = await reelIndexPin(page);
    expect(short.end - short.start).toBeLessThanOrEqual(2);

    await page.getByRole('button', { name: /^SHORT FILMS\b/i }).click();
    await expect(page.locator('.ri-row')).toHaveCount(2);
    expect(
      await page.evaluate(
        () =>
          [...document.querySelectorAll('.ri-nudge')].every(
            (el) => el.getBoundingClientRect().width > 0,
          ) &&
          [...document.querySelectorAll('.ri-creator')].every(
            (el) => el.getBoundingClientRect().width > 0,
          ),
      ),
    ).toBe(true);

    await page.getByRole('button', { name: /^ALL\b/i }).click();
    await expect(page.locator('.ri-row')).toHaveCount(12);
    await expect(page).not.toHaveURL(/category=/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(start);
    const full = await reelIndexPin(page);
    expect(full.end).toBeGreaterThan(full.start + 100);
  });

  test('every tab renders titles and creators', async ({ page }) => {
    await openReelIndex(page);
    for (const [name, count] of [
      [/^DESIGN\b/i, 3],
      [/^CINEMA\b/i, 4],
    ] as const) {
      await page.getByRole('button', { name }).click();
      await expect(page.locator('.ri-row')).toHaveCount(count);
      expect(
        await page.evaluate(
          () =>
            [...document.querySelectorAll('.ri-nudge')].every(
              (el) => el.textContent!.trim().length > 0 && el.getBoundingClientRect().width > 0,
            ) &&
            [...document.querySelectorAll('.ri-creator')].every(
              (el) => el.textContent!.trim().length > 0 && el.getBoundingClientRect().width > 0,
            ),
        ),
      ).toBe(true);
    }
  });

  test('hover peeks a graded thumbnail and widens the spine', async ({ page }) => {
    await openReelIndex(page);
    const row = page.locator('.ri-row').first();
    // whole pixels: the assertion is "the peek must not grow the row", and a
    // fractional layout read (92.99998 vs 93) is not growth
    const height = () => row.evaluate((el) => Math.round(el.getBoundingClientRect().height));
    const before = await height();
    await expect(row.locator('.ri-preview')).toHaveCSS('opacity', '0');
    const restWidth = await row
      .locator('.ri-bar')
      .evaluate((el) => el.getBoundingClientRect().width);
    expect(restWidth).toBeGreaterThanOrEqual(4);

    await row.hover();
    await expect(row.locator('.ri-preview')).toHaveCSS('opacity', '1');
    await expect
      .poll(() => row.locator('.ri-bar').evaluate((el) => el.getBoundingClientRect().width))
      .toBeGreaterThan(restWidth);
    const hoverWidth = await row
      .locator('.ri-bar')
      .evaluate((el) => el.getBoundingClientRect().width);
    expect(hoverWidth).toBeGreaterThan(restWidth);
    expect(await height()).toBe(before);
    await expect(row.locator('.ri-preview img')).toHaveCSS('filter', /grayscale\(1\)/);
    await expect(row.locator('.ri-bar')).toHaveCSS('filter', 'none');
  });

  test('blur is monotonic down the list and zero at half height', async ({ page }) => {
    await openReelIndex(page);
    const samples = await page.evaluate(() => {
      const viewport = document.querySelector('.ri-viewport')!.getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>('[data-ri-row]')]
        .map((row, i) => {
          const rect = row.getBoundingClientRect();
          const centre = rect.top + rect.height / 2 - viewport.top;
          const content = row.querySelector('[data-ri-content]')!;
          return {
            i,
            fraction: centre / viewport.height,
            blur: Number.parseFloat(getComputedStyle(content).getPropertyValue('--ri-blur')),
          };
        })
        .filter((sample) => sample.fraction >= 0 && sample.fraction <= 1);
    });

    const half = samples.reduce((a, b) =>
      Math.abs(a.fraction - 0.5) < Math.abs(b.fraction - 0.5) ? a : b,
    );
    expect(half.blur).toBe(0);

    for (let i = 1; i < samples.length; i++) {
      expect(samples[i].blur).toBeGreaterThanOrEqual(samples[i - 1].blur);
    }
  });

  test('rows blur toward the list bottom and sharpen as they move up', async ({ page }) => {
    await openReelIndex(page);
    const { start, end } = await reelIndexPin(page);
    expect(end - start).toBeGreaterThan(400);

    // The blur band is the bottom 30% of the list viewport (FADE_ZONE), so the
    // row to watch is the one sitting low in it — not a fixed index, which at
    // pin start sits far above the band and is sharp by design.
    const inbox = async () =>
      page.evaluate(() => {
        const viewport = document.querySelector('.ri-viewport')!.getBoundingClientRect();
        const rows = [...document.querySelectorAll<HTMLElement>('[data-ri-row]')];
        let best = { index: -1, blur: 0, distance: Infinity };
        rows.forEach((row, index) => {
          const rect = row.getBoundingClientRect();
          const centre = rect.top + rect.height / 2 - viewport.top;
          const fraction = centre / viewport.height;
          const blur = Number.parseFloat(
            getComputedStyle(row.querySelector('[data-ri-content]')!).getPropertyValue('--ri-blur'),
          );
          const distance = Math.abs(fraction - 0.9);
          if (fraction > 0.75 && fraction < 1 && distance < best.distance) {
            best = { index, blur, distance };
          }
        });
        return best;
      });

    await scrollToY(page, start + 150);
    const low = await inbox();
    expect(low.index).toBeGreaterThanOrEqual(0);
    expect(low.blur).toBeGreaterThan(0);

    // Scrolling down carries that row up the viewport, so it sharpens.
    await scrollToY(page, start + 340);
    expect(await rowBlur(page, low.index)).toBeLessThan(low.blur / 2);

    // Blur is a function of the row's position, not of the scroll history:
    // returning to the same scroll offset restores the same value.
    await scrollToY(page, start + 150);
    expect(await rowBlur(page, low.index)).toBeCloseTo(low.blur, 1);
  });

  test('keyboard focus scrolls an offscreen row into view', async ({ page }) => {
    await openReelIndex(page);
    const { start } = await reelIndexPin(page);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(start);

    let reachedRow = false;
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      const active = await page.evaluate(() => {
        const el = document.activeElement;
        const rows = [...document.querySelectorAll('[data-ri-row]')];
        return { isRow: !!el?.hasAttribute('data-ri-row'), index: rows.indexOf(el as Element) };
      });
      if (active.isRow && active.index >= 8) {
        reachedRow = true;
        break;
      }
    }
    expect(reachedRow).toBe(true);

    await expect
      .poll(() => page.evaluate(() => window.scrollY), { timeout: 4000 })
      .toBeGreaterThanOrEqual(start);
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(
      await page.evaluate(() =>
        Number(document.querySelector<HTMLElement>('#section-carousel')!.dataset.archiveEnd),
      ),
    );
    expect(await page.evaluate(() => document.activeElement?.hasAttribute('data-ri-row'))).toBe(
      true,
    );
  });

  test('a row opens the ticket; arrows wrap and Escape restores scroll', async ({ page }) => {
    await openReelIndex(page);
    const before = await page.evaluate(() => window.scrollY);

    await page.locator('.ri-row').first().click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toHaveCount(1);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    await expect(dialog.locator("article[aria-label^='Helvetica']")).toBeVisible();
    await expect(page.locator('html.projector-hold')).toHaveCount(1);

    const counter = dialog.locator('.ri-nav-count');
    await expect(counter).toHaveAttribute('data-count', '01');
    await page.keyboard.press('ArrowRight');
    await expect(counter).toHaveAttribute('data-count', '02');
    for (let i = 0; i < 11; i++) await page.keyboard.press('ArrowRight');
    await expect(counter).toHaveAttribute('data-count', '01');

    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(page.locator('html.projector-hold')).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
  });

  test('rapid alternating arrows and mid-glide pointer drag keep ticket state consistent', async ({
    page,
  }) => {
    await openReelIndex(page);
    await page.locator('.ri-row').first().click();
    const dialog = page.locator('dialog[open]');
    const counter = dialog.locator('.ri-nav-count');
    await expect(counter).toHaveAttribute('data-count', '01');

    // Rapid alternating sequence during active glides: +1, -1, +1, +1, -1 => +1 net ("02").
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await expect(counter).toHaveAttribute('data-count', '02');

    // Wait for track transform to settle at x === 0 before starting the mid-glide drag check.
    await expect
      .poll(() =>
        dialog.locator('.ri-track').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41),
      )
      .toBe(0);

    // Position pointer before starting the glide so the drag intercepts it immediately.
    const stageBox = await dialog.locator('.ri-stage-viewport').boundingBox();
    expect(stageBox).not.toBeNull();
    const cx = stageBox!.x + stageBox!.width / 2;
    const cy = stageBox!.y + stageBox!.height / 2;
    await page.mouse.move(cx, cy);

    // Trigger a glide toward "03", then interrupt immediately with a small horizontal drag and release.
    await page.keyboard.press('ArrowRight');
    await page.mouse.down();
    await page.mouse.move(cx + 24, cy, { steps: 3 });
    await page.mouse.up();

    // Drag cancelled the glide and snapped back without advancing past "02".
    await expect
      .poll(() =>
        dialog.locator('.ri-track').evaluate((el) => Math.round(new DOMMatrix(getComputedStyle(el).transform).m41)),
      )
      .toBe(0);
    await expect(counter).toHaveAttribute('data-count', '02');

    // A subsequent ArrowRight must advance by 1 ("02" -> "03"), proving pendingStepRef was cleared.
    await page.keyboard.press('ArrowRight');
    await expect(counter).toHaveAttribute('data-count', '03');
  });

  test('clicking the dimmed backdrop closes the ticket', async ({ page }) => {
    await openReelIndex(page);
    await page.locator('.ri-row').first().click();
    await expect(page.locator('dialog[open]')).toHaveCount(1);

    await page.mouse.click(10, 10);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  });

  test('the modal ticket is one die-cut card: full-bleed picture, round bites, no plate', async ({
    page,
  }) => {
    await openReelIndex(page);
    await page.locator('.ri-row').first().click();
    const dialog = page.locator('dialog[open]');
    const shell = dialog.locator('.ri-ticket-shell');
    await expect(shell).toBeVisible();

    const geom = await page.evaluate(() => {
      const shell = document.querySelector<HTMLElement>('.ri-ticket-shell')!;
      const video = document.querySelector<HTMLElement>('.ri-ticket-video')!;
      const paper = document.querySelector<HTMLElement>('.ri-ticket-paper')!;
      const dlg = document.querySelector<HTMLElement>('dialog[open]')!;
      const box = (el: Element) => el.getBoundingClientRect();
      const s = box(shell);
      const v = box(video);
      const p = box(paper);
      const plate = getComputedStyle(dlg);
      return {
        edgeToEdge: Math.abs(v.left - s.left) < 1 && Math.abs(v.height - s.height) < 1,
        seam: Number((p.left - v.right).toFixed(2)),
        mask: getComputedStyle(video).maskImage,
        composite: getComputedStyle(video).maskComposite,
        plate: {
          bg: plate.backgroundColor,
          border: plate.borderTopWidth,
          pad: plate.padding,
        },
        shellCenteredInDialog: Math.abs(s.left + s.width / 2 - (box(dlg).left + box(dlg).width / 2)),
      };
    });

    // the picture reaches the card's edge; the halves overlap, never gap
    expect(geom.edgeToEdge).toBe(true);
    expect(geom.seam).toBeLessThanOrEqual(0);
    expect(geom.seam).toBeGreaterThan(-3);

    // four fixed-radius bites intersected into the silhouette
    expect(geom.mask).toContain('radial-gradient');
    expect(geom.mask).toContain('14px');
    expect(geom.composite).toContain('intersect');

    // the old dark plate around the card is gone; dialog spans viewport for peeks
    expect(geom.plate).toEqual({ bg: 'rgba(0, 0, 0, 0)', border: '0px', pad: '0px' });
    expect(geom.shellCenteredInDialog).toBeLessThan(2);

    // the opened ticket is a link to YouTube, not an in-site player
    await expect(dialog.locator('.ri-ticket-video')).toHaveAttribute('href', /youtube\.com\/watch/);
    await expect(dialog.locator('.ri-ticket-video')).toHaveAttribute('target', '_blank');
    await expect(dialog.locator('.ri-ticket-video')).toHaveAttribute('rel', 'noopener noreferrer');
    const paperWatch = dialog.locator('.ri-ticket-paper .ri-take-watch');
    await expect(paperWatch).toHaveAttribute('href', /youtube\.com\/watch/);
    await expect(paperWatch).toHaveAttribute('target', '_blank');
    await expect(paperWatch).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(paperWatch).toHaveAccessibleName(/opens in a new tab/);

    // the WATCH stub is a link as well — never a button without a handler
    // (ADR-0019: both the picture and the stub go to the Reel on YouTube)
    await expect(dialog.locator('button.ticket-stub')).toHaveCount(0);
    // the stub lives on the compact mobile ticket, which is `md:hidden` at
    // this viewport — assert the contract, not the visibility
    const stub = dialog.locator('a.ticket-stub').first();
    await expect(stub).toHaveAttribute('href', /youtube\.com\/watch/);
    await expect(stub).toHaveAttribute('target', '_blank');
    await expect(stub).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(stub).toHaveAttribute('aria-label', /opens in a new tab/);
  });

  test('the opened paper panel follows the Category and never prints below 12px', async ({
    page,
  }) => {
    await openReelIndex(page);
    const cases = [
      { tab: /^DESIGN\b/i, label: 'SPEAKER', code: 'DK-001', count: 3 },
      { tab: /^MUSIC\b/i, label: 'ARTIST', code: 'DK-004', count: 3 },
      { tab: /^CINEMA\b/i, label: 'DIRECTOR', code: 'DK-007', count: 4 },
      { tab: /^SHORT FILMS\b/i, label: 'CREATOR', code: 'DK-011', count: 2 },
    ];

    for (const c of cases) {
      const tab = page.getByRole('button', { name: c.tab });
      await tab.click();
      await expect(tab).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.ri-row')).toHaveCount(c.count);
      await page.locator('.ri-row').first().click();
      const dialog = page.locator('dialog[open]');
      await expect(dialog.locator('.ri-ticket-paper .ri-take-code')).toHaveText(c.code);
      await expect(dialog.locator('.ri-ticket-paper .ri-take-meta-dt').first()).toHaveText(c.label);
      await expect(dialog.locator('.ri-ticket-paper .ri-take-label')).toHaveText('MY TAKE');

      const tooSmall = await dialog
        .locator('.ri-ticket-paper')
        .evaluate((paper) =>
          [...paper.querySelectorAll<HTMLElement>('*')]
            .map((el) => Number.parseFloat(getComputedStyle(el).fontSize))
            .filter((size) => size < 12),
        );
      expect(tooSmall).toEqual([]);

      await page.keyboard.press('Escape');
      await expect(page.locator('dialog[open]')).toHaveCount(0);
    }
  });

  test('continuous track shows Projector Gate side cards, glides cleanly both ways, and zero ghosts', async ({
    page,
  }) => {
    await openReelIndex(page);
    await page.locator('.ri-row').first().click();
    const dialog = page.locator('dialog[open]');
    const counter = dialog.locator('.ri-nav-count');
    const prevPeek = dialog.locator('[data-ticket-peek="prev"]');
    const nextPeek = dialog.locator('[data-ticket-peek="next"]');
    const centerCard = dialog.locator('[data-ticket-active] [data-slot-card]');
    const track = dialog.locator('.ri-track');

    await expect(dialog.locator('.ri-center-frame')).toHaveCount(0);
    await expect(prevPeek).toBeVisible();
    await expect(nextPeek).toBeVisible();
    await expect(counter).toHaveAttribute('data-count', '01');
    await expect(dialog.locator('[data-ticket-outgoing]')).toHaveCount(0);

    // Right paper stub never overlaps the WATCH footer inside the ticket.
    const stubBounds = await dialog.evaluate(() => {
      const main = document.querySelector('.ri-ticket-paper .ri-take-main')!;
      const foot = document.querySelector('.ri-ticket-paper .ri-take-foot')!;
      return {
        mainBottom: main.getBoundingClientRect().bottom,
        footTop: foot.getBoundingClientRect().top,
      };
    });
    expect(stubBounds.mainBottom).toBeLessThanOrEqual(stubBounds.footTop + 2);

    // Center ticket stays straight with no clip-path; side slots angle back in 3D perspective.
    await expect(centerCard).toHaveCSS('clip-path', 'none');
    const nextSlotStyle = await dialog
      .locator('[data-track-slot="1"]')
      .evaluate((el) => ({
        transform: getComputedStyle(el).transform,
        opacity: Number(getComputedStyle(el).opacity),
        clipPath: getComputedStyle(el.querySelector('[data-slot-card]')!).clipPath,
      }));
    expect(nextSlotStyle.clipPath).toBe('none');
    expect(nextSlotStyle.transform).toContain('matrix3d');
    expect(nextSlotStyle.opacity).toBeLessThan(0.8);

    // Clicking Prev arrow moves cleanly left from 01 / 12 to 12 / 12.
    await dialog.locator('[data-dir="prev"]').click();
    await expect(counter).toHaveAttribute('data-count', '12');
    await expect(track).toHaveCSS('transform', /matrix\(1, 0, 0, 1, 0, 0\)|none/, {
      timeout: 3_000,
    });

    // Clicking Next arrow returns cleanly right once to 01 / 12.
    await dialog.locator('[data-dir="next"]').click();
    await expect(counter).toHaveAttribute('data-count', '01');
    await expect(track).toHaveCSS('transform', /matrix\(1, 0, 0, 1, 0, 0\)|none/, {
      timeout: 3_000,
    });

    const nextBox = await nextPeek.boundingBox();
    expect(nextBox).not.toBeNull();
    await nextPeek.click({ position: { x: 40, y: (nextBox?.height ?? 160) / 2 } });
    await expect(counter).toHaveAttribute('data-count', '02');
    await expect(dialog.locator('[data-ticket-outgoing]')).toHaveCount(0);

    await expect(track).toHaveCSS('transform', /matrix\(1, 0, 0, 1, 0, 0\)|none/, {
      timeout: 3_000,
    });

    const prevBox = await prevPeek.boundingBox();
    expect(prevBox).not.toBeNull();
    await prevPeek.click({
      position: { x: (prevBox?.width ?? 400) - 40, y: (prevBox?.height ?? 160) / 2 },
    });
    await expect(counter).toHaveAttribute('data-count', '01');
    await expect(dialog.locator('[data-ticket-outgoing]')).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('stepping ticket under reduced motion mounts no outgoing ghost and disables masks', async ({
      page,
    }) => {
      await openReelIndex(page);
      await page.locator('.ri-row').first().click();
      const dialog = page.locator('dialog[open]');
      await expect(dialog.locator('.ri-nav-count')).toHaveAttribute('data-count', '01');
      await expect(dialog.locator('[data-ticket-peek="next"] [data-slot-card]')).toHaveCSS(
        'clip-path',
        'none',
      );

      await dialog.locator('[data-dir="next"]').click();
      await expect(dialog.locator('.ri-nav-count')).toHaveAttribute('data-count', '02');
      await expect(dialog.locator('[data-ticket-outgoing]')).toHaveCount(0);
    });

    test('keeps the pin and leaves rows sharp', async ({ page }) => {
      await openReelIndex(page);
      const { start, end } = await reelIndexPin(page);
      await scrollToY(page, start + 200);

      expect(end).toBeGreaterThan(start);
      expect(
        await page.evaluate(() =>
          Math.round(document.querySelector('.ri-header')!.getBoundingClientRect().top),
        ),
      ).toBe(0);
      expect(await rowBlur(page, 8)).toBe(0);
      expect(await page.evaluate(() => document.documentElement.classList.contains('lenis'))).toBe(
        false,
      );
    });
  });

  test('a 30 row list keeps one pin and keeps moving', async ({ page }) => {
    await openReelIndex(page);
    await page.evaluate(() => {
      const list = document.querySelector('.ri-rows')!;
      const source = [...list.children];
      while (list.children.length < 30) {
        list.append(source[list.children.length % source.length].cloneNode(true));
      }
      window.dispatchEvent(new Event('resize'));
    });

    // the resize triggers a debounced ScrollTrigger refresh: wait for the
    // measured pin range instead of sleeping through it
    await expect
      .poll(
        async () => {
          const { start, end } = await reelIndexPin(page);
          return end - start;
        },
        { timeout: 15_000 },
      )
      .toBeGreaterThan(1000);

    const { start, end } = await reelIndexPin(page);
    expect(await page.locator('.ri-row')).toHaveCount(30);
    expect(end - start).toBeGreaterThan(1000);

    await scrollToY(page, start + 600);
    const state = await page.evaluate(() => ({
      headerTop: Math.round(document.querySelector('.ri-header')!.getBoundingClientRect().top),
      listY: getComputedStyle(document.querySelector('.ri-list')!).transform,
      blurred: [...document.querySelectorAll('[data-ri-content]')].filter(
        (el) => getComputedStyle(el).getPropertyValue('--ri-blur') !== '0px',
      ).length,
    }));
    expect(state.headerTop).toBe(0);
    expect(state.listY).not.toBe('none');
    expect(state.blurred).toBeGreaterThan(0);
  });

  test('cinema marquee footer loads plate, opens a Surprise Ticket, and rewinds to top', async ({
    page,
  }) => {
    await openReelIndex(page);
    const bottomY = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    await scrollToY(page, bottomY);

    const footer = page.locator('footer.mq-footer');
    await expect(footer).toBeVisible();
    await expect
      .poll(() =>
        footer.locator('img.mq-scene-plate').evaluate((img) => {
          const el = img as HTMLImageElement;
          return el.complete && el.naturalWidth > 0;
        }),
      )
      .toBe(true);
    await expect(footer.getByRole('link', { name: /GitHub/i })).toBeVisible();

    await page.getByRole('button', { name: 'Surprise Ticket' }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);

    await page.getByRole('button', { name: 'Rewind to Top' }).click();
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBeLessThanOrEqual(4);
  });
});
