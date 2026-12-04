# Palette experiment: warmer archive, rejected signal red

Status: active experiment from commit `d8c7560`. The warmer neutrals are still
under trial. The in-gamut red candidate was rejected and reverted. If the
neutrals do not work either, restore every value in the baseline section below.

## Baseline palette to restore

Core tokens in `src/app/globals.css`:

```css
--color-ink: oklch(0.148 0.009 65);       /* #0d0a07 */
--color-ink-2: oklch(0.2 0.022 70);       /* #1d140b */
--color-bone: oklch(0.915 0.04 88);       /* #eee2c5 */
--color-bone-dim: oklch(0.74 0.052 80);   /* #bca886 */
--color-smoke: oklch(0.65 0.05 75);       /* #a18b6d */
--color-amber: oklch(0.775 0.13 78);      /* #e3ab4a */
--color-signal: oklch(0.628 0.258 29.2);  /* clipped to #ff0000 in Chromium */
--color-teal: oklch(0.66 0.099 195);      /* #33a5a5 */
--color-rust: oklch(0.66 0.125 42);       /* #d17652 */
--color-hairline: oklch(0.915 0.04 88 / 0.16);
```

Derived literals tied to the old ink:

- Gradients, scrims and dialog backdrop used `oklch(0.148 0.009 65 / alpha)`.
- `categoryCarousel.css` depth shade used `oklch(0.148 0.009 65 / 0.6)`.
- `layout.tsx` viewport `themeColor` and `manifest.ts` colors were `#0d0a07`.
- The shadow comment referred to the ink's hue as `65`.

## Experimental values now applied

```css
--color-ink: oklch(0.165 0.018 60);       /* #140c07 */
--color-ink-2: oklch(0.235 0.028 62);     /* #281b10 */
--color-bone: oklch(0.925 0.055 85);      /* #f7e4bd */
--color-smoke: oklch(0.68 0.062 72);      /* #b1936e */
```

Unchanged: `--color-signal`, `--color-bone-dim`, `--color-amber`, `--color-teal`,
`--color-rust`, `--color-hairline`, the plate colors and all shadow colors.

Derived literals were moved to `oklch(0.165 0.018 60 / alpha)`, and metadata
colors to `#140c07`, so veils and the browser chrome track the new ground.

## Rejected red candidate

`--color-signal: oklch(0.62 0.205 27)` rendered as `#e8403b` and read pink or
coral, not blood red, in the title plate. It was reverted to the baseline
`oklch(0.628 0.258 29.2)`. Do not retry this hue and chroma combination.

## Measured pairs on the experimental ink

- Bone on ink: `15.47:1`
- Smoke on ink: `6.70:1`
- Baseline signal, Chromium `#ff0000`, on this ink: `4.84:1`
- This ink on a baseline signal chip: `4.84:1`

Baseline for the same pairs on `#0d0a07`:

- Bone: `15.34:1`
- Smoke: `6.04:1`
- Signal: `4.94:1`

## Experiment 2: landing ground #851a17

A new `--color-landing: oklch(0.404 0.143 27.6)` token was added. Only the
Prelude and Theater section roots use `bg-landing`. The Archive, loader,
dialogs, plate red and UI accents stay as they were.

Measured on `#851a17`: bone `7.78:1`, smoke `3.37:1`, signal `2.43:1`,
plate white `9.73:1`, plate ink `2.04:1`. The red label and smoke meta on
this ground will visibly weaken, which is part of what this experiment shows.

Revert: remove `--color-landing` and change the two `bg-landing` classes back
to `bg-ink`.

## Experiment 3: red-whisper ground (chosen)

`--color-landing` is now `oklch(0.245 0.07 14)`, `#3b0f16`, "Red whisper". It was
picked from a nine-ground board: near-black reds through to pink. The board is
now replaced by a palette sheet at the end of the page.

Why this ground wins: bone measures `13.31:1` and the smoke meta labels
`5.72:1`, so the small labels the old `#851a17` ground weakened at `3.37:1` are
back over AA. The trade is saturation: at this lightness the ground reads as a
warm red-black, not a red page.

Measured against `#3b0f16`:

| Token | Value | Hex | Ratio |
| --- | --- | --- | --- |
| `--color-bone` | `0.925 0.055 85` | `#f7e4bd` | 13.31:1 |
| `--color-bone-dim` | `0.74 0.052 80` | `#bca886` | 7.18:1 |
| `--color-smoke` | `0.68 0.062 72` | `#b1936e` | 5.72:1 |
| `--color-amber` | `0.775 0.13 78` | `#e3ab4a` | 8.04:1 |
| `--color-signal` | `0.628 0.258 29.2` | `#ff0001` (clips to `#ff0000`) | 4.16:1 |
| `--color-signal-lift` | `0.72 0.174 22` | `#ff7072` | 6.20:1 |
| `--color-teal` | `0.66 0.099 195` | `#33a5a5` | 5.59:1 |
| `--color-rust` | `0.66 0.125 42` | `#d17652` | 5.10:1 |

Proposed ground steps, shown on the sheet but not yet consumed by markup:

| Name | Value | Hex |
| --- | --- | --- |
| `--color-landing-deep` | `0.185 0.048 14` | `#24080c` |
| `--color-landing-raised` | `0.30 0.078 14` | `#4d1a22` |

`--color-hairline` is bone at 16% alpha, which renders as `#7d6a58` over this
ground.

One decision is open. The hand-written labels (`i am`, `Hello`, `there`) use
`--color-signal`. On the red ground the base red measures `4.16:1` and reads as
tone on tone, so `--color-signal-lift` at `6.20:1` is the proposed swap for
those labels only; the plate and chips keep the base signal.

Revert: set `--color-landing` back to `oklch(0.404 0.143 27.6)` for the old red
ground, or to `none` and change the two `bg-landing` classes back to `bg-ink`.
Delete `--color-signal-lift` if the lift is not used.

## Revert

The simplest revert is to restore the files changed after `d8c7560`. The exact
baseline values are listed above. The experiment deliberately avoids touching
content, type, layout or motion, so reverting the color values is sufficient.
