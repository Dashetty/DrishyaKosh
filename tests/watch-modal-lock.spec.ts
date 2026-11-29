import { test, expect, type Page } from "@playwright/test";

/**
 * Watch lightbox scroll lock, now behind the ReelIndex ticket dialog.
 *
 * The ticket dialog owns the projector hold for its lifetime; the nested
 * WatchModal is told `holdManaged` so closing it releases neither the film
 * treatment nor the scroll lock while the ticket is still open. Reduced
 * motion runs native scroll — SmoothScroll never constructs Lenis — so the
 * document itself is locked.
 */

const scrollToIndex = async (page: Page) => {
  await page.evaluate(() => {
    const section = document.getElementById("section-carousel");
    if (!section) throw new Error("archive index missing");
    section.scrollIntoView({ behavior: "instant", block: "start" });
  });
  await page.waitForTimeout(600);
};

const openWatch = async (page: Page) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(600); // reduced motion finishes the intro on mount
  await scrollToIndex(page);
  await page.locator(".ri-row").first().click();
  await expect(page.locator("dialog[open]")).toHaveCount(1);
  await page.locator("dialog[open] button.ticket-stub").first().click();
  await expect(page.locator("dialog[open]")).toHaveCount(2);
};

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);
const hasClass = (page: Page, name: string) =>
  page.evaluate((c) => document.documentElement.classList.contains(c), name);

test.describe("Watch lightbox scroll lock (ReelIndex)", () => {
  test.describe("reduced motion (native scroll)", () => {
    test.use({ reducedMotion: "reduce" });

    test("wheel cannot scroll the page behind the lightbox", async ({ page }) => {
      await openWatch(page);
      const before = await scrollY(page);

      await page.mouse.move(720, 450);
      await page.mouse.wheel(0, 1600);
      await page.waitForTimeout(400);

      expect(await scrollY(page)).toBe(before);
      // the document-level fallback is the no-Lenis path only
      expect(await hasClass(page, "projector-hold-native")).toBe(true);
      // ...and it really puts the document in a non-scrollable state while
      // reserving the scrollbar gutter (no sideways stage shift on close)
      expect(
        await page.evaluate(() => {
          const style = getComputedStyle(document.documentElement);
          return { overflow: style.overflow, gutter: style.scrollbarGutter };
        }),
      ).toEqual({ overflow: "hidden", gutter: "stable" });
    });

    test("closing the ticket releases native scrolling", async ({ page }) => {
      await openWatch(page);
      // Escape closes the top lightbox first; the ticket still holds.
      await page.keyboard.press("Escape");
      await expect(page.locator("dialog[open]")).toHaveCount(1);
      expect(await hasClass(page, "projector-hold-native")).toBe(true);

      await page.keyboard.press("Escape");
      await expect(page.locator("dialog[open]")).toHaveCount(0);
      expect(await hasClass(page, "projector-hold-native")).toBe(false);
      expect(
        await page.evaluate(
          () => getComputedStyle(document.documentElement).overflow,
        ),
      ).not.toBe("hidden");

      const before = await scrollY(page);
      await page.mouse.move(720, 450);
      await page.mouse.wheel(0, 1200);
      await page.waitForTimeout(400);
      expect(await scrollY(page)).not.toBe(before);
    });
  });

  test("Lenis keeps owning the lock", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(3000); // intro overlay exit

    await scrollToIndex(page);
    await page.locator(".ri-row").first().click();
    await page.locator("dialog[open] button.ticket-stub").first().click();
    await expect(page.locator("dialog[open]")).toHaveCount(2);

    expect(await hasClass(page, "projector-hold")).toBe(true);
    expect(await hasClass(page, "projector-hold-native")).toBe(false);
  });
});
