# ADR-0018: Intro Cover — the Opening Card Rides Over the Pinned Intro

**Status**: Accepted · **Date**: 2026-12-02 · **Amends**: ADR-0007 (Prelude motion — the card no longer takes the Threshold with it), ADR-0017 §Motion (compose + hold)

## Context

ADR-0017 put the opening card on a black stage below the intro, so the two
screens handed off the ordinary way: the intro scrolled up, the card scrolled
in behind it. The Curator asked for the card to **slide on top of** the intro
instead — the intro stays put and the black stage climbs it, the way a sheet
of card is laid over a page. Two constraints came with it:

- The card's **type should fade in**, but the **photograph must not fade**.
  A photograph that dissolves reads as a slideshow slide, not as a printed
  plate.
- The card is now the thing doing the covering, so it cannot itself fade,
  scale up from nothing, or arrive translucent: a see-through cover shows the
  intro through it.

The rest of the page (the hold, the handoff to the archive, the intro's own
beat) should not change.

## Decision

1. **The intro pins, the card covers it.** With the cover on, the intro
   section becomes `200svh` and its panel `position: sticky; top: 0;
   height: 100svh`. The card section is pulled up one viewport
   (`margin-top: -100svh`) and painted above the intro (`z-index: 20` against
   the intro's `10`). The card's own top edge stays at the panel's natural
   height, so nothing moves when the cover switches on — only one viewport of
   scroll is inserted between the two sections. Total document height is
   unchanged.

   The extra viewport is `min-height` on the section, **not** padding: a
   sticky box is constrained to its parent's content box, and a panel that
   fills that box exactly has nowhere to travel. Padding sits outside the
   content box and silently produces a static panel.

2. **The cover only turns on when it can be honest.** `Prelude` measures the
   panel after mount (and on resize, font load, and a reduced-motion change)
   and sets `data-intro-cover` on `<html>` only when the panel fits one
   viewport. A phone's intro is ~40% taller than the screen; pinning that
   would park its last lines under the incoming card, so on phones the intro
   simply scrolls. Reduced motion gets no pin either — a scroll-locked panel
   is the kind of scroll-driven movement that setting exists to remove.

3. **The card is solid; only its print fades.** The compose timeline keeps the
   photograph's develop (clip downward from the seam, black wash lifting,
   `1.1 → 1` scale) and drops the photograph's opacity animation. The corner
   labels, the wordmark and the tagline fade in instead of wiping. The shell
   carries no entry transform or opacity at all; the card is complete as a
   surface from the first pixel of the cover.

4. **The resting hidden state is the server markup.** The printed type ships
   at `opacity: 0`, the photo clipped, the develop wash up. The type tweens
   use `immediateRender: false` so the resting state stays exactly what the
   server painted, and the effect cleanup restores that paint explicitly — a
   bare `clearProps` strips the JSX styles React has already rendered and
   never re-applies.

5. **The Threshold stops gating on scroll.** The card now covers the bottom
   edge within the first notch, so "WELCOME TO" cannot wait for the visitor's
   first scroll: it lands on its own delay at the end of the intro's cascade.
   The intro's per-element drift is retimed to the cover span (`top top` →
   `50% top`, one viewport), and the welcome fade is gone — the card covers
   it.

## Consequences

**Positive**
- The card reads as a physical object laid over the intro, which is the
  reference's own metaphor (a printed plate on black).
- The photograph never dissolves; it develops, which is the one reveal that
  suits a still plate.
- Phones and reduced-motion visitors keep the simple scroll — no content is
  ever hidden behind the incoming card.

**Negative**
- The intro's fit is a measured condition, so a future addition to the intro
  that pushes it past one viewport quietly turns the cover off. That is the
  intended failure direction (a normal scroll), but it is invisible in review.
- One more viewport of scroll between the intro and the card on desktop.

**Neutral**
- The document height is unchanged: `200svh + 200svh − 100svh`.
- The card's hold and handoff are untouched.
- `tests/flash-detection.spec.ts` locks the cover: the intro stays at the top
  of the screen while the stage climbs, the card is opaque at rest, the type
  is hidden until its beat, and the photo is clipped and developing.
