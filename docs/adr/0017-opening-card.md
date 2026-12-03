# The opening card — a floating red plate replaces the Swiss poster

The second screen is now the **opening card** from
`public/HeroSection/MAIN_INSPO.png`, built at 101% of its geometry: a rounded
card floating on a black stage, a deep red type field over the curated
shoreline plate, one line of high-contrast serif, two tone-on-tone corner
labels and a tracked tagline. ADR-0015's Swiss poster (the giant `D`, the
diagonal blocks, the alphabet and numeral specimens, the crest colophon) is
retired from the page. The Prelude still hands off to it with "WELCOME TO",
and the archive still follows it.

## Measured off the reference (1366 × 768)

| Part | Reference | Implementation |
|------|-----------|----------------|
| stage | pure black, `#000` | `--card-stage` |
| card | 1213 × 616 at (76, 76) | `88.8vw` wide, 80.2svh capped |
| radius | 34px | `2.8cqw` |
| red | `#AB0000`, 342px tall (55.5%) | `--card-red`, `28.2cqw` |
| seam | hard cut, photo 274px tall (44.5%) | photo at the asset's 4.427 aspect |
| wordmark | 985 × 102 ink, x190 | `textLength=1000`, `82.5cqw` |
| gap wordmark → tagline | 42px ink to ink | `3.17cqw` |
| tagline | 528 × 20, pure white | `2.06cqw`, `#fff` |
| labels | 21px inset, top 23px, cap 13px, ink `#3D0000` | `1.73cqw` / `1.74cqw`, `1.45cqw` |
| field → seam | 53px | `3.82cqw` |

Everything inside the card is sized in `cqw` against the card's own width
(`container-type: inline-size`), so the type, insets, radius and seam scale as
one piece. The card's width is capped by height (`157.9svh`) so the stage
keeps its 10% top and bottom margins on any desktop aspect.

The photograph is the supplied `public/HeroSection/MAIN IMAGE`, upscaled 2×
and served as AVIF/WebP from `public/hero/`. Its own aspect is what sets the
card's height: no crop on desktop.

## Type

**P22 Parrish Roman** — the archive's existing quote face — for the wordmark,
tagline and labels. It is the only serif in the brand, and the reference's
high-contrast serif is a genre match. It is heavier than the reference's
light Didone: no other shipped face is closer, and the brief forbids adding a
font. The wordmark is an SVG with `textLength` so the lockup is exact and can
never wrap or mis-track. Nimbus Sans no longer preloads; it stays registered
for the retired poster.

Because Parrish is a text serif, its stems are about twice the Didone's
weight. The wordmark therefore knocks a 5-unit hairline of the field's own red
out of every edge (`paint-order: fill` plus a `--card-red` stroke). That drops
the lockup's ink coverage from 34% of its box to 21%, against the reference's
17%, without substituting a face. The same trick is *not* applied to the
tagline or the labels: at 25px and 17px the knockout would eat the serifs.

The corner labels read `CURATED TASTED` (a space, no periods) and
`ESTB. MMXXVI`, as in the reference; the numerals are tracked out 0.18em so
both corner blocks end flush with the card's margins.

## Motion

ADR-0018 changed the entry: the card no longer rises with the page but
**rides over the pinned intro** (see that ADR for the mechanism). One
`min-h-[200svh]` section with a sticky `100svh` stage. The compose is spent on
the cover travel (`top bottom → top top`), so the card is finished exactly as
the stage pins and there is never a bare black screen:

1. **Cover** — the black stage climbs the screen. The card is solid the whole
   way (it is the covering panel); its print is laid down as it arrives: the
   corner labels, the wordmark and the tagline fade in, while the photograph
   develops downward from the seam under a black wash and settles from 110%
   to 100%. The photograph is never faded — a dissolving photograph reads as
   a slideshow, not a plate.
2. **Hold** (`top top → bottom bottom`, one viewport) — the type block and the
   photograph drift 6px against each other, the card breathes 0.4%. Nothing
   fades, nothing re-enters.
3. **Handoff** — the section scrolls away whole.

The shell (`data-card-shell`) is only the container and the hold's origin; the
card (`data-card`) owns the hold scale. Reduced motion renders the finished
card, no pin, no transform.

## Considered Options

- **Keep the Swiss poster (ADR-0015)** — rejected by the Curator: this card is
  the intended opening screen.
- **Full-bleed card** — rejected: the black stage and the rounded corners are
  the reference's frame.
- **Signal red** — rejected: `--color-signal` clips to `#FF0000` in Chromium
  and cannot hold the reference's deep red. The card owns a local `#AB0000`.
- **A lighter Didone from outside the brand** — rejected: the brief allows only
  the shipped faces. P22 Parrish is the closest and the weight difference is
  documented here rather than hidden.
- **Compose time-based on load** — rejected: with the Prelude above it, a card
  that prints itself before it is on screen wastes the entrance. The scroll is
  the timeline.
- **A fixed-ratio card on mobile** — rejected: a 16:9 card is a sliver on a
  phone. The portrait card fills 85svh, the field keeps the top half and the
  photograph crops to the figure.

## Consequences

- `TitleCard.tsx` renders the card; `Theater.tsx` is retired and its
  `.plate-*` stylesheet is removed (the component file remains for history).
- `page.tsx` is now Prelude → TitleCard → ReelIndex → Footer.
- The preload moves from Nimbus Sans to P22 Parrish.
- `tests/flash-detection.spec.ts` checks the card's server-hidden compose
  state, the completed pin start, and the one-way hold drift.
- The corner labels are decorative (`aria-hidden`): their tone-on-tone ink is
  intentionally below AA and duplicates nothing that is only available there.
  The wordmark's meaning lives in the section's `h1`.
