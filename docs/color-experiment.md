# Palette experiment: warmer archive, rejected signal red

Status: closed. The warmer neutrals and the red-whisper landing ground
(#3b0f16) both shipped and are live in `src/app/globals.css`; the in-gamut red
candidate was rejected and reverted. This file is the record of how the values
were reached, not an open task. The baseline section below is the revert recipe
if the direction is ever reopened.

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

## Experiment 4: the hand-written marks, measured

The three hand-written marks (`i am`, `Hello`, `there`) used `--color-signal`
on the red ground. The token pair promised `4.16:1`. The rendered pixels told a
different story, because the grain sheet covers the page and the hand font has
thin strokes that antialias into the ground.

Measured glyph core against the rendered ground `#3c1118`, from screenshots at
3x:

| Mark | Size | Old rendered ink | Old ratio |
| --- | --- | --- | --- |
| `i am` | 1.35rem | `#db0606` | 3.14:1 |
| `Hello` | 1.3rem | `#fe0404` | 4.07:1 |
| `there` | 1.3rem | `#fe0404` | 4.07:1 |

So the widest word passed large-text AA at the token level and only by a
whisker on screen, and `i am` sat below it. The complaint that the words
vanish into the ground was correct.

### What the page uses now

A new token, `--color-hand-mark: oklch(0.72 0.16 14)`, `#f77586`. It keeps the
ground's own hue (14) and lifts the lightness, so the mark is the same red with
more light rather than a new colour. Declared against the ground it is
`6.22:1`; rendered it measures `6.05:1` at 1.35rem and `6.15:1` at 1.3rem.

A `.hand-mark` class in `globals.css` sets that colour and a soft shadow,
`0 1px 2px oklch(0.14 0.06 14 / 0.5)`. The shadow does not change the glyph
contrast. It darkens the ground under the stroke by 24%, which is what gives
the letterform an edge.

The plate, the category chips and the small star beside the portrait keep the
base `--color-signal`. Only red text on a red ground moved.

### Alternatives shown in the footer study

Six reds, all measured as rendered pixels on the real ground at 2rem:

| Name | Hex | oklch | Rendered |
| --- | --- | --- | --- |
| Signal (previous) | `#ff0001` | `0.628 0.258 29.2` | 4.07:1 |
| Ground lift (chosen) | `#f77586` | `0.72 0.16 14` | 6.15:1 |
| Lift 22 | `#ff7172` | `0.72 0.174 22` | 6.16:1 |
| Vermilion | `#fe6652` | `0.70 0.19 30` | 5.67:1 |
| Ash rose | `#d08789` | `0.70 0.09 18` | 5.89:1 |
| Rose | `#fd93a7` | `0.78 0.13 8` | 7.73:1 |

Five shadow treatments were measured by comparing the ground under a stroke
with the open ground beside it:

| Treatment | Shadow | Ground under the stroke |
| --- | --- | --- |
| None | `none` | unchanged |
| Soft (chosen) | `0 1px 2px oklch(0.14 0.06 14 / 0.5)` | 24% darker |
| Deep | `0 2px 5px oklch(0.10 0.05 14 / 0.75)` | 24% darker, wider |
| Press | `0 1px 0 oklch(0.11 0.05 14 / 0.85)` | 82% darker, crisp |
| Halo | `0 0 14px oklch(0.45 0.15 16 / 0.5)` | 12% lighter |

Soft and Deep tie on the number. Soft was chosen because the wider blur of Deep
reached the letters beside it. Halo brightens the surround, which softens the
letterform instead of seating it.

### Warm trial on `i am`

On review the lifted red read pink. `i am` now uses
`--color-hand-mark-warm: oklch(0.791 0.134 79.5)`, `#e8b04a`, which is one
step above `--color-amber` and joins the amber hand-writing inside the copy.
The other two marks keep the red.

Measured on the rendered ground: `i am` `8.24:1` in place and `8.33:1` in the
study at the same size, where the wider words measure `8.34:1`. The two red
marks stay at `6.11:1` and `6.15:1`. The soft shadow is unchanged.

The footer study now also shows three mixes: red for all three, amber for
`i am`, and amber for all three.

### Final marks

On review the goldie won for every mark, so all three use one token,
`--color-hand-mark: oklch(0.791 0.134 79.5)`, `#e8b04a`, at `8.24:1` rendered
on the ground. `--color-hand-mark-warm` and the lifted red are gone. The shadow
stays.

The ruby smiley and the hand-drawn star beside the portrait were removed at the
same time, because both were red marks competing with the ground.

Revert: set the three spans in `Prelude.tsx` back to `text-signal`, remove
`--color-hand-mark` and `.hand-mark`.

## Revert

The simplest revert is to restore the files changed after `d8c7560`. The exact
baseline values are listed above. The experiment deliberately avoids touching
content, type, layout or motion, so reverting the color values is sufficient.

---

## Experiment 5: one hue, two exposures

Status: not started. This is the next colour task.

The page should run on two grounds that trade places. The landing and the
loader take ground A. The archive, the ticket and the footer take ground B.
Both grounds come from one hue, so the page reads as one film stock at two
exposures, not as two colours.

### Fixed

- Hue `H` stays constant across both grounds.
- Ground A carries `bone`, `bone-dim`, `smoke`, `amber` and `hand-mark`.
- Ground B carries `bone`, `bone-dim`, `smoke` and `amber`.
- Signal red stays on the plate only, so it does not enter this test.

### Variants

Six pairs, built from three separations and two directions.

| Pair | Separations | Direction |
| --- | --- | --- |
| 1 | `ΔL 0.05` | A lighter than B |
| 2 | `ΔL 0.05` | A darker than B |
| 3 | `ΔL 0.12` | A lighter than B |
| 4 | `ΔL 0.12` | A darker than B |
| 5 | `ΔL 0.20` | A lighter than B |
| 6 | `ΔL 0.20` | A darker than B |

Chroma moves with lightness, not against it, so the higher step keeps its
colour instead of washing out.

### What the board shows

Each pair is one row with three parts.

1. A landing block on ground A, carrying the hand marks, the meta labels and a
   body line.
2. An archive block on ground B, carrying a category chip, a title and a
   meta line.
3. A hard 1:1 boundary where the two grounds meet. The seam is the failure
   point: a bad pair reads as two pages stapled together.

Each row reports the rendered ratio for every text step on both grounds, and
the `ΔL` in L* terms, so the pair that reads as two exposures shows its number.

### What decides it

- Every text step passes large-text AA on its own ground.
- The seam reads as a change of exposure, not a change of colour.
- The pair holds at hue `H` chosen by eye on the rendered page, not on a chart.

Revert: the board is a temporary component; delete it and the block that mounts
it, and keep the two ground tokens it settles.

## Hover grammar

Signal red stays on the plate and on the first Category spine. It never
appears as a response to a pointer, because at `4.16:1` on the ground it clips
to pure red and shouts louder than the content it belongs to.

Interactive hover moves inside the warm family instead. The Archive pill rests
on `bone` and warms to `amber`, and its arrow disc takes the same amber.

| State | Pill | Ink text on pill | Pill against the ground |
| --- | --- | --- | --- |
| Rest | `bone` | `15.47:1` | `13.26:1` |
| Hover | `amber` | `9.39:1` | `8.05:1` |

The arrow disc sits at `ink`, one step off the ground, so it reads as a hole in
the pill rather than as a second shape. Its glyph measures `15.47:1` at rest
and `9.39:1` on hover, which are the same two numbers as the pill's own text
because the glyph takes the pill's colour on each state.
