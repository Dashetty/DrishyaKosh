# The title plate — a Swiss poster replaces the title card

The opening act (ACT I) is now a **Swiss poster** instead of a golden-age
title card. The reference is the Miedinger/Helvetica poster in
`Inspo/2d978cad96881958f1a576ede638b8c1.jpg`: a flat red field
(`--plate-red`, ≈ `#e4231c`), black and white only, one giant cropped white
letterform as the ground, and a set of type blocks each sitting on its own
diagonal. The Theater card's curtain, proscenium, Broadway marquee and
Caslon playbill (ADR-0014) are retired from the page; the Prelude still
hands off to ACT I, and the archive still follows it.

> **Amendment — remove the blank separation.** The lift, bare ink stage,
> idle snap and ACT II intertitle described below are retired: they left a
> stale blank stretch between the plate and the deck. The pin now ends on the
> composed plate, which scrolls straight onto the Archive's stage. The rest
> of the ADR (poster, type, two-layer rule) stands.

The sheet is composed out of eight blocks, mapped one-for-one onto the
reference's devices:

| Block | Copy | Pose | Colour |
|-------|------|------|--------|
| ground | a giant `D` | −7° | white on red |
| year | `2026` | 56° | white |
| wordmark | `DRISHYAKOSH` | −15° | black (crossing the D) |
| name | `HARDEEP DILIP SHETTY` | 55° | white |
| alphabet | `A…Z` specimen, three lines | 16° | white |
| paragraph | the tagline | 23° | black (on the D) |
| numerals | `0123456789 !?&%` | −18° | black |
| ampersand | `&`, cropped by the sheet | −8° | white |

A bottom-left **colophon** (the reel-mark crest plus "a personal archive of
moving pictures") is always on the sheet, at every progress. The mark
therefore still parks over ACT I, but as printed matter in the colophon
rather than ADR-0014's gold crest between marquee and credits.

## Type

**Nimbus Sans** (URW's metric clone of Helvetica) regular + bold, subset to
the plate's alphabet and served from `public/fonts/`. The reference is
Helvetica itself, so the closest true cut beats a lookalike; `--font-plate`
is the only new token. Broadway and Caslon Antique are no longer registered
or preloaded. Nimbus is display: `block` and preloaded, because the plate is
the second screen and a fallback flash would read as a layout error.

## Motion

One pinned scene, `min-h-[200svh]`, scrubbed off the page's own scroll
(`top top → bottom bottom`, scrub 0.55 — see ADR-0014 for why a Lenis page
scrubs tighter than the house 1.1):

1. **Compose** (0 → 0.72) — every block travels in along its own axis,
   over-rotated and hidden, and settles into its exact pose. The stagger is
   short relative to each tween, so the blocks overlap in flight the way a
   poster is built in passes. The D and the colophon are the ground: never
   animated in, so the first paint is a printed sheet being filled rather
   than an empty red field.
2. **Hold** (0.72 → 1) — the blocks drift a few pixels along their axes at
   different rates; the poster breathes without wobbling. No CSS animation
   owns any transformed element (the old halo/breathe/mote layers are gone
   with the card).
3. **Handoff** — the pin releases on the composed plate. The section scrolls
   away normally and the Archive's sticky stage, already fading up behind
   it, takes the screen. No lift, no bare stage, no intertitle.

Each block is two layers: `.plate-el` owns the anchor and the static pose
(CSS, never touched by GSAP) and its inner `[data-plate]` is the only
element the scrub transforms. A single layer would let a rotation tween
overwrite the poster's angles mid-scrub.

## Considered Options

- **Keep the curtain title card (ADR-0014)** — rejected by the Curator: the
  photographic drape and the Broadway/Caslon pair introduced a second visual
  language, and the Swiss reference is the intended one.
- **Ship Helvetica itself** — rejected on licensing; Nimbus Sans is its
  metric clone and reads identically at poster scale.
- **A literal transcription of the reference's copy** — rejected: the
  blocks are re-cast as the archive's own content (year, name, wordmark,
  specimen, tagline), which is what makes the homage belong to DrishyaKosh.
- **Animate each block's outer layer** — rejected: the tween's rotation
  would stomp the block's pose (see the two-layer rule above).

## Consequences

- `Theater.tsx` is rewritten (same component name and `[data-hero-scrub]`
  marker, so the Reel Mark's zone ladder is unchanged).
- Broadway (and its 3D variants) and Caslon Antique leave the stylesheet and
  the document head; the woff2 files stay in `public/fonts/` like the other
  retired assets. The curtain/swag AVIF/WebP assets likewise stay in
  `public/HeroSection/` but are no longer referenced or preloaded.
- `tests/flash-detection.spec.ts` checks that blocks are server-hidden and
  only the scroll composes them, and that the sheet never leaves its place.
  `scripts/theater-shots.mjs` samples the compose/hold beats plus the
  reduced-motion still.
- Reduced motion renders the finished plate, no pin and no sweep.
- ADR-0014, its three-act choreography and plans 0010–0012 are superseded;
  they remain as history. The Prelude's Threshold now simply holds
  "WELCOME TO" across the seam as the red field rises — there is no arched
  marquee to complete the sentence.
