# Next session handoff

Last commit: `8ef078e` (2026-12-04). This doc describes the work done after it.

## What this session did

One thread: the landing page colour. Earlier sessions had left two experiments
open, and this session closed them.

1. **Warmer neutrals (experiment 1, still uncommitted).** `--color-ink` is
   `oklch(0.165 0.018 60)`, `--color-ink-2` `oklch(0.235 0.028 62)`,
   `--color-bone` `oklch(0.925 0.055 85)`, `--color-smoke` `oklch(0.68 0.062 72)`.
   Every literal that used the old ink (`oklch(0.148 0.009 65 / …)`), plus
   `themeColor` in `layout.tsx` and both colours in `manifest.ts`, now uses
   `#140c07`.
2. **Landing ground (experiment 2, closed).** The first red, `#851a17`, is
   gone. It failed AA on the smoke meta labels at `3.37:1`.
3. **Landing ground (experiment 3, chosen).** `--color-landing` is
   `oklch(0.245 0.07 14)`, `#3b0f16`, named "Red whisper". Chosen from a
   nine-ground board that ran from near-black reds to pink. Bone is `13.31:1`
   and smoke is `5.72:1` on it, so the small labels pass AA again.
4. **Palette sheet.** The footer now ends with a sheet that lists every token
   that sits on the red ground, with the ratio each one measures. The board
   that picked the ground is replaced by this sheet.

The full table, the reason for each value and the revert steps live in
`docs/color-experiment.md`, section "Experiment 3". Read that first. Do not
duplicate the numbers here, because two copies drift.

## New and changed files

| File | Role |
| --- | --- |
| `src/app/globals.css` | Ground token, neutral tokens, new `--color-signal-lift` |
| `src/components/PaletteBoard.tsx` | **Temporary** palette sheet, no picker logic |
| `src/components/Footer.tsx` | One marked block mounts the sheet |
| `src/components/Prelude.tsx` | `bg-ink` to `bg-landing` on the intro section |
| `src/components/Theater.tsx` | `bg-ink` to `bg-landing` (still unwired) |
| `src/app/layout.tsx`, `src/app/manifest.ts` | Theme colour follows the new ink |
| `docs/color-experiment.md` | Experiment log, measurements, revert steps |
| `AGENTS.md` | New rule: use the `simple-english` skill for replies and docs |
| `.agents/skills/simple-english/` | Project copy of that skill |
| `skills-lock.json` | Lock entry for the skill, plus key order from the tool |

## Open decisions

1. **Which red for the hand-written labels.** `i am`, `Hello` and `there` use
   `--color-signal`. On the red ground that measures `4.16:1`, so it holds only
   at large size and reads as tone on tone. `--color-signal-lift`
   (`oklch(0.72 0.174 22)`, `#ff7072`, `6.20:1`) is the proposed swap for those
   three labels only. The plate and the category chips keep the base signal.
   The scale and the hairline numbers come from `docs/color-experiment.md`.
   To apply: change `text-signal` to `text-signal-lift` on the three spans in
   `Prelude.tsx` (around lines 318, 344 and 352 at the time of writing).
2. **Two proposed ground steps.** `--color-landing-deep` (`#24080c`) and
   `--color-landing-raised` (`#4d1a22`) appear on the sheet, but no markup
   consumes them yet. Add them to `globals.css` only when a role needs them.
3. **Remove the sheet.** It is temporary and ships with the page. When the
   palette is signed off, delete `src/components/PaletteBoard.tsx` and the
   block marked `TEMPORARY palette test` in `Footer.tsx`. Then drop the
   "Experiment 3" section from the doc.
4. **Carried over: plan 0013, dialog exit.** A CSS-only exit still does not
   fade in Chromium, because opacity freezes at `1` after `dialog[open]` goes
   false. The plan is a JS close class: intercept Esc and backdrop, add
   `is-closing`, animate opacity, translate and scale for 180ms with
   `cubic-bezier(0.23, 1, 0.32, 1)`, then call `dlg.close()` and `onClose()`.
   Reduced motion uses opacity only for 120ms. `holdManaged` and focus return
   stay as they are. This was not touched today.

## Verification state at handoff

- `npx tsc --noEmit` clean.
- `npx oxlint .` clean.
- `npx eslint . --max-warnings=1` clean except the pre-existing
  `react-hooks/set-state-in-effect` warning at `src/app/page.tsx:26`. Do not
  fix it without a decision.
- `npx next build` clean.
- Playwright suite was not run this session. Run it before the next deploy.
- The palette sheet was checked by loading the page: 12 rows, no console
  errors, no sideways scroll at 390px, and the intro ground paints `#3b0f16`.

## How to see the work

- `npx next dev`, then open `http://localhost:3000` and scroll to the bottom.
  The sheet sits under the credit line.
- A second dev server cannot start while one is running. Next prints
  `kill <pid>`, and that is the way to restart.
- Use `git show 9f94121` and later commits for the Archive work. This doc only
  covers the colour thread.

## Constraints to remember

- Do not change content strings.
- Do not add em dashes in new copy or code comments.
- Do not remove branded typography, labels or design elements without asking.
  Keep `font-display` utilities in the markup.
- Keep the aperture cursor, the pin, the blur, the hover states and the modal
  behaviour.
- Write chat replies and documents with the `simple-english` skill.
