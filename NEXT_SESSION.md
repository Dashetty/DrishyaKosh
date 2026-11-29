# Next session handoff

End-of-day commit: `7aca95f`. Baseline before that commit: `bce0642`.

## State of the work

The Archive has been rebuilt as a pinned vertical index. The page is
`Prelude -> Theater -> ReelIndex -> Footer`. `ReelCarousel.tsx`, `SiteNav.tsx`,
`Hero.tsx`, `ReelStrip.tsx`, `Intertitle.tsx` and `CategoryChooser.tsx` remain
in the tree unwired.

Implemented and verified:

- `ReelIndex.tsx` with a pinned `100dvh` section, one ScrollTrigger with id
  `archive-pin`, scrubbed list movement in a clipped viewport, and normal page
  handoff after the last row. Measured `data-archive-start` and
  `data-archive-end` are written on every refresh.
- Fixed four-column row grid: 80px code, capped 26rem title and creator,
  flexible tagline, 140px category. Title uses explicit `font-display` and the
  existing Unbounded face. Creator uses `0.75rem`, `0.12em`, `--color-bone-dim`.
  Row accessible names include both title and creator.
- Reveal math retuned: `FADE_ZONE = 0.30`, `MAX_BLUR = 10`, `MIN_OPACITY = 0.3`,
  `MAX_OFFSET_Y = 12`, `FADE_EXPONENT = 2.2`. Position uses the row centre,
  `p = clamp((centre - zoneStart) / zone, 0, 1)`, `e = p ^ 2.2`, blur
  `10 * e`, opacity `1 - 0.7 * p ^ 1.6`, y `12 * e`. Positive y only.
  `p = 0` rows are forced sharp once and skipped. Colour bars stay outside
  `.ri-content` and never blur.
- Hover: row tint, 5px to 7px spine, 3px title nudge, arrow up and right,
  graded 16:9 thumbnail. Aperture cursor contracts over `.ri-row`.
- Ticket dialog with wrapping arrow nav, Esc and backdrop close, nested
  `WatchModal` with `holdManaged`, Lenis or native scroll lock fallback.
- Filter tabs, `?category=` deep links, footer category links as filter only.
  Filter changes fade out, refresh, then scroll to `trigger.start` with a
  Lenis or native fallback. Focus on an offscreen row scrolls the page.
- Reduced motion keeps the pin and list movement, drops blur and uses native
  scroll.
- Project rule added to `AGENTS.md`: never remove branded type, labels,
  colours, icons or recognisable design elements during a refactor without
  asking. Preserve explicit `font-display` utilities.

Screenshots for the reveal tune are at:

- `screenshots/reveal-rest-1440.png`
- `screenshots/reveal-mid-1440.png`

They are gitignored local artifacts.

## Pending decision: plan 0013 dialog exit

`plans/0013-dialog-exit-transition.md` is partially applied. Entrances already
existed in `src/app/globals.css`. We added `display` and `overlay` with
`allow-discrete`, a base closed state, and a reduced-motion opacity block.
Full Playwright suite passes, 18/18.

However the CSS-only exit does not visually fade in Chromium 153. Probe
results:

- After Escape, `dialog[open]` is false and `display` stays `block` briefly.
- Opacity stays at `1` and freezes, even with an explicit
  `dialog:not([open]) { opacity: 0 }` override.
- The backdrop/display hold works, but the content does not fade.

Recommended next step is to amend plan 0013 to use a JS close class:

1. Intercept Esc and backdrop close.
2. Add `is-closing`, animate opacity, translate and scale for 180ms with
   `cubic-bezier(0.23, 1, 0.32, 1)`.
3. Call `dlg.close()` and `onClose()` after the 180ms.
4. Reduced motion should use opacity only for 120ms.
5. Keep `holdManaged` and focus return intact.

Alternative options are to accept an effectively instant visual close with
the current CSS, or revert plan 0013 entirely and keep enter-only motion.

Plan 0014 is fully executed: `active:bg-bone/[0.08]` on `.ri-row`, 120ms active
transition, immediate under reduced motion.

## Verification commands

- `pnpm exec tsc --noEmit`
- `pnpm exec playwright test`
- `pnpm build`
- `pnpm lint`

At handoff time: typecheck, full Playwright suite and build were clean.
`pnpm lint` still reports the pre-existing `setState` in effect at
`src/app/page.tsx:26` for the `?category=` deep link, plus four pre-existing
warnings. Do not change that without an explicit decision.

## Constraints to remember

- Do not change content strings.
- Do not add em dashes in new copy or code comments.
- Existing em dashes in the video data stay.
- Do not remove branded typography or recognisable design elements without
  asking.
- Keep the aperture cursor.
- Keep the pin, blur, focus, hover and modal behaviour unless asked.
- Ask before adding a progressive blur overlay, because it would blur the
  colour bars.
