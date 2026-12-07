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

## Landing texture (signed off)

The landing ground carries a printed tooth, drawn in CSS: one grey turbulence
tile at 200px, mixed at soft light under the content, so the red keeps its hue
and only its exposure moves. It is scoped to `.prelude::before` and never
touches the rest of the page. The owner picked this one from four mixes.

Measured at the shipped strength of 0.55: single pixels move between
`rgb(49, 16, 21)` and `rgb(80, 30, 40)`, a 31 level swing, where the old grain
managed 7. Worst-case text contrast on the lightest patch: `smoke` 4.67,
`bone-dim` 5.83, `amber` 6.54, `hand-mark` 7.10, `bone` 10.78. All pass.

One lever, `--tex-strength` on `.prelude`, currently 0.55.

## Portrait frame (signed off)

The landing portrait is now a print inside the viewfinder ring from
`public/Retro Analog Viewfinder Overlay.png`. The owner picked route 1 from four
live previews at real size: the cream card of the scan becomes a 4:5 mat with a
soft inner edge, so the photo melts into the paper. The exposure scale from the
scan's right margin stays as a decorative strip on the mat's right rim.

The mat is `public/portrait-frame@3x.webp`, 1008 by 1260, 40 KB. It is the cream
card of the scan (980 by 950 at 66,200) stretched to 4:5, with a window 78 px in
from the edge and a 9 px blur on the inner edge. The scale is
`public/portrait-scale@3x.webp`, 36 by 577, 4.8 KB, cut at 1069,471 with an alpha
edge. It renders 20 by 320 inside a 336 by 420 card, so 5.95% of the width and
76.2% of the height, and 15 by 245 on a 257 by 321 phone card.

The card keeps its 1.9rem radius and the paper shadow. The `border-bone/25`
hairline is gone because the mat carries the edge. Both tape strips are gone at
the owner's request; a different tape comes later. The `.portrait-grade::after`
vignette is deleted: a pseudo element never renders on an img, so it had never
painted, and the mat now does that work.

The mat and the scale are decorative and `aria-hidden`. The photo's alt text is
unchanged. The ring and the scale are not text, so no new contrast pair was
measured; the copy is untouched.

Open: the scale sits on the mat's right rim. The first preview hung it outside
the card, where it crowded the paragraph, so the owner accepted the rim.

## Cleanup and grain (this round)

Ten files left the tree because no route reached them: `Hero`, `ReelCarousel`
and `categoryCarousel.css`, `SiteNav`, `ReelStrip`, `Intertitle`,
`CategoryChooser`, `Theater`, `Sprockets`, `WatchModal`. `TicketFrame` stays
because `ReelIndex` renders it. `public/hero/ruby-smiley.webp` is gone with the
smiley. Dead CSS went too: the Nimbus faces, `--font-plate`, `.duotone*`,
`.frame-scrim`, `.deg-slot`, `.anim-flicker`, `.anim-leak`.

The loader now sits on `landing`, so the first paint and the page share one
ground. Measured, the loader renders `rgb(59, 15, 22)`, which is `#3b0f16`.

`scripts/optimize-theater.mjs` and `scripts/optimize-hero-frame.mjs` are
deleted; both only produced assets for the removed components.

`Grain.tsx` now runs at 9 percent with the `anim-grain` step animation, on a
sheet that overhangs every edge by 8 percent. It lifts the page by about five
levels out of 255, so it is visible. The decision to keep or drop it is open.

## New and changed files

| File | Role |
| --- | --- |
| `src/app/globals.css` | Ground token, neutral tokens, new `--color-signal-lift` |
| `src/components/SectionPaletteBoard.tsx` | **Temporary** section-palette study, three directions |
| `src/components/Footer.tsx` | One marked block mounts the study |
| `src/components/Prelude.tsx` | `bg-ink` to `bg-landing` on the intro section |
| `src/components/Theater.tsx` | `bg-ink` to `bg-landing` (still unwired) |
| `src/app/layout.tsx`, `src/app/manifest.ts` | Theme colour follows the new ink |
| `docs/color-experiment.md` | Experiment log, measurements, revert steps |
| `AGENTS.md` | New rule: use the `simple-english` skill for replies and docs |
| `.agents/skills/simple-english/` | Project copy of that skill |
| `skills-lock.json` | Lock entry for the skill, plus key order from the tool |

## Open decisions

1. **Hand-written marks: settled.** All three marks use one token,
   `--color-hand-mark` (`oklch(0.791 0.134 79.5)`, `#e8b04a`), with the
   `.hand-mark` shadow. Rendered `8.24:1` on the ground. The lifted red, the
   ruby smiley and the hand-drawn star are gone.
2. **Two proposed ground steps.** `--color-landing-deep` (`#24080c`) and
   `--color-landing-raised` (`#4d1a22`) appear on the sheet, but no markup
   consumes them yet. Add them to `globals.css` only when a role needs them.
3. **Remove the study.** It is temporary and ships with the page. When a
   direction is chosen, delete `src/components/SectionPaletteBoard.tsx` and the
   marked block in `Footer.tsx`. Then drop experiments 3 and 4 from the doc.
4. **Carried over: plan 0013, dialog exit.** A CSS-only exit still does not
   fade in Chromium, because opacity freezes at `1` after `dialog[open]` goes
   false. The plan is a JS close class: intercept Esc and backdrop, add
   `is-closing`, animate opacity, translate and scale for 180ms with
   `cubic-bezier(0.23, 1, 0.32, 1)`, then call `dlg.close()` and `onClose()`.
   Reduced motion uses opacity only for 120ms. `holdManaged` and focus return
   stay as they are. This was not touched today.

5. **Colour system for the next pass.** Build the board in
   `docs/color-experiment.md` Experiment 5 first: one hue, six lightness pairs,
   measured on rendered pixels. Choose the hue from that board, not from a chart. The intent is two grounds that trade
   places: the landing and the loader share one, the title card and the archive
   share the other. A second idea is to make the two grounds one hue at two
   lightness steps. Today the loader is `ink` (`#140c07`) and the landing is
   `red whisper` (`#3b0f16`), while the title card plate is cream paper and the
   archive is `ink`. Nothing changes until the pairing is chosen.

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
- The portrait frame was checked at 1440 and 390: no console errors, no
  sideways scroll, and the frame is crisp at 2x.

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
