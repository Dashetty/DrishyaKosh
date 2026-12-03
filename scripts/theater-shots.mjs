/**
 * RETIRED (ADR-0017) — the `.plate-*` poster this samples no longer renders.
 * The opening card replaced it; its beats are covered by
 * tests/flash-detection.spec.ts. Kept for history.
 *
 * Title-plate QA shots — desktop + mobile, intro skipped, sampling the
 * poster's scroll composition: compose → hold → a direct handoff to the
 * Archive, plus the finished still under reduced motion. There is no lift
 * and no idle snap, so every beat is the raw scrub state.
 * Usage: node scripts/theater-shots.mjs
 */
import { chromium } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch();
const errors = [];

/* fractions of the pin's scroll travel — compose (0→0.72), hold (→1) */
const BEATS = [0, 0.18, 0.36, 0.54, 0.72, 0.86, 1];

async function shot(name, viewport, { reduced = false } = {}) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  const page = await ctx.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`[${name}] ${m.text()}`);
  });
  page.on("pageerror", (e) => errors.push(`[${name}] pageerror: ${e.message}`));
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem("dk-intro", "1");
    } catch {}
  });
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });

  // hydrate, then park the plate at its pin start (the compose begins there)
  for (let i = 0; i < 120; i++) {
    const found = await page
      .evaluate(() => {
        const el = document.querySelector("[data-hero-scrub]");
        if (!el) return false;
        el.scrollIntoView({ behavior: "instant", block: "start" });
        return true;
      })
      .catch(() => false);
    if (found) break;
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(1200); // fonts + hydration

  if (reduced) {
    await page.screenshot({ path: `screenshots/theater-${name}.png` });
    await ctx.close();
    return;
  }

  const { top, travel } = await page.evaluate(() => {
    const el = document.querySelector("[data-hero-scrub]");
    return { top: el.offsetTop, travel: el.offsetHeight - window.innerHeight };
  });

  for (let i = 0; i < BEATS.length; i++) {
    // +1 keeps beat 0 out of the Lenis settle that precedes the pin
    const y = Math.round(top + travel * BEATS[i]) + 1;
    await page.evaluate((v) => window.scrollTo({ top: v, behavior: "instant" }), y);
    // scrub 0.55 catch-up + Lenis settle
    await page.waitForTimeout(1400);
    await page.screenshot({
      path: `screenshots/theater-${name}-beat-${String(i).padStart(2, "0")}.png`,
    });
  }

  await ctx.close();
}

await shot("desktop", { width: 1440, height: 900 });
await shot("mobile", { width: 390, height: 844 });
await shot("reduced-motion", { width: 1440, height: 900 }, { reduced: true });
await browser.close();
console.log(errors.length ? errors.join("\n") : "no console errors");
