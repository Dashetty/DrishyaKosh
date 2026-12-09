import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { test, expect, type Page } from "@playwright/test";
import { gotoHome } from "./harness";

/**
 * Zero-screenshot telemetry. Numbers only: runtime errors, image health,
 * scroll settle, geometry, CLS/long tasks and reduced-motion readability.
 * Motion feel is checked by the user in a live browser.
 */
type Telemetry = {
  scenario: string;
  project: string;
  viewport: { width: number; height: number } | null;
  pageErrors: string[];
  brokenSameOriginImages: string[];
  remoteImageWarnings: string[];
  scrollY: number;
  scrollDrift: number;
  horizontalOverflow: number;
  stuckHidden: string[];
  cls: number;
  longTasks: number;
  layoutCount: number;
};

const AUDIT_DIR = join(process.cwd(), ".audit");
const AUDIT_FILE = join(AUDIT_DIR, "telemetry.json");

function recordTelemetry(payload: Telemetry) {
  mkdirSync(AUDIT_DIR, { recursive: true });
  let records: Telemetry[] = [];
  try {
    if (existsSync(AUDIT_FILE)) {
      const parsed: unknown = JSON.parse(readFileSync(AUDIT_FILE, "utf8"));
      if (Array.isArray(parsed)) records = parsed as Telemetry[];
    }
  } catch {
    // A stale or partial file is replaced rather than failing a test run.
  }
  records.push(payload);
  writeFileSync(AUDIT_FILE, `${JSON.stringify(records, null, 2)}\n`);
  console.log(JSON.stringify(payload));
}

/** Install layout-shift and long-task collectors before any page script runs. */
async function installPerfObservers(page: Page) {
  await page.addInitScript(() => {
    const state = { cls: 0, longTasks: 0 };
    (window as unknown as { __dkPerf?: typeof state }).__dkPerf = state;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & {
          hadRecentInput?: boolean;
          value?: number;
        };
        if (!shift.hadRecentInput && typeof shift.value === "number") {
          state.cls += shift.value;
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => {
      state.longTasks += list.getEntries().length;
    }).observe({ type: "longtask", buffered: true });
  });
}

/** Resolve when scrollY has not moved for four frames and at least 250ms. */
const waitForSettle = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const started = performance.now();
        let last = window.scrollY;
        let stableFrames = 0;
        const frame = (now: number) => {
          const current = window.scrollY;
          stableFrames = Math.abs(current - last) < 0.5 ? stableFrames + 1 : 0;
          last = current;
          if ((stableFrames >= 4 && now - started >= 250) || now - started >= 4000) {
            resolve(current);
          } else {
            requestAnimationFrame(frame);
          }
        };
        requestAnimationFrame(frame);
      }),
  );

const imageHealth = (page: Page) =>
  page.evaluate(() => {
    const brokenSameOrigin: string[] = [];
    const remoteWarnings: string[] = [];
    for (const img of Array.from(document.images)) {
      const rect = img.getBoundingClientRect();
      const style = getComputedStyle(img);
      const visible =
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        style.opacity !== "0";
      if (!visible || !img.complete || img.naturalWidth !== 0) continue;
      const src = img.currentSrc || img.src;
      if (new URL(src, window.location.href).origin === window.location.origin) {
        brokenSameOrigin.push(src);
      } else {
        remoteWarnings.push(src);
      }
    }
    return {
      brokenSameOrigin: [...new Set(brokenSameOrigin)],
      remoteWarnings: [...new Set(remoteWarnings)],
    };
  });

/** Only primary content: the main landmark and visible card shells. */
const hiddenLandmarks = (page: Page) =>
  page.evaluate(() => {
    const inViewport = (el: Element) => {
      const rect = el.getBoundingClientRect();
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        rect.top < window.innerHeight &&
        rect.bottom > 0
      );
    };
    return Array.from(document.querySelectorAll("main, [data-card-shell]"))
      .filter((el) => inViewport(el) && getComputedStyle(el).opacity === "0")
      .map((el) =>
        el.hasAttribute("data-card-shell")
          ? "[data-card-shell]"
          : el.tagName.toLowerCase(),
      );
  });

const perfSnapshot = (page: Page) =>
  page.evaluate(() => {
    const state = (
      window as unknown as { __dkPerf?: { cls: number; longTasks: number } }
    ).__dkPerf;
    return { cls: state?.cls ?? 0, longTasks: state?.longTasks ?? 0 };
  });

test.describe("zero-screenshot motion telemetry", () => {
  test("runtime, scroll settle, geometry and performance", async (
    { page },
    testInfo,
  ) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await installPerfObservers(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");

    // the intro gates native scrolling, so scroll settle is meaningless until
    // it has handed over; wait on that signal, never on the clock
    await gotoHome(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await waitForSettle(page);

    const viewport = page.viewportSize();
    await page.mouse.move(
      viewport ? viewport.width / 2 : 720,
      viewport ? viewport.height / 2 : 450,
    );
    await page.mouse.wheel(0, 1800);
    const scrollY = await waitForSettle(page);
    await page.waitForTimeout(300);
    const settledY = await page.evaluate(() => window.scrollY);

    const geometry = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    const health = await imageHealth(page);
    const stuckHidden = await hiddenLandmarks(page);
    const perf = await perfSnapshot(page);

    const result = (await cdp.send("Performance.getMetrics")) as {
      metrics: Array<{ name: string; value: number }>;
    };
    const layoutCount =
      result.metrics.find((metric) => metric.name === "LayoutCount")?.value ?? 0;

    const payload: Telemetry = {
      scenario: "runtime-scroll-geometry-performance",
      project: testInfo.project.name,
      viewport,
      pageErrors,
      brokenSameOriginImages: health.brokenSameOrigin,
      remoteImageWarnings: health.remoteWarnings,
      scrollY,
      scrollDrift: Math.abs(settledY - scrollY),
      horizontalOverflow: geometry.scrollWidth - geometry.innerWidth,
      stuckHidden,
      cls: perf.cls,
      longTasks: perf.longTasks,
      layoutCount,
    };
    recordTelemetry(payload);

    expect(pageErrors).toEqual([]);
    expect(health.brokenSameOrigin).toEqual([]);
    expect(scrollY).toBeGreaterThan(0);
    expect(payload.scrollDrift).toBeLessThanOrEqual(2);
    expect(payload.horizontalOverflow).toBeLessThanOrEqual(1);
    expect(perf.cls).toBeLessThan(0.1);
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("renders without errors or hidden primary content", async (
      { page },
      testInfo,
    ) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await gotoHome(page);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await waitForSettle(page);

      const health = await imageHealth(page);
      const stuckHidden = await hiddenLandmarks(page);
      const payload: Telemetry = {
        scenario: "reduced-motion",
        project: testInfo.project.name,
        viewport: page.viewportSize(),
        pageErrors,
        brokenSameOriginImages: health.brokenSameOrigin,
        remoteImageWarnings: health.remoteWarnings,
        scrollY: await page.evaluate(() => window.scrollY),
        scrollDrift: 0,
        horizontalOverflow: await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
        stuckHidden,
        cls: 0,
        longTasks: 0,
        layoutCount: 0,
      };
      recordTelemetry(payload);

      expect(pageErrors).toEqual([]);
      expect(health.brokenSameOrigin).toEqual([]);
      expect(stuckHidden).toEqual([]);
    });
  });
});
