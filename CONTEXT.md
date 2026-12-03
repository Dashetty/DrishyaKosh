# DrishyaKosh — Domain Glossary

Terms of art for the archive. Use these exact words in issues, code names, and
copy; do not drift to synonyms.

## Glossary

> **Terminology change (2026-10-24)** — approved by the Curator: **Reel** now
> means *one specific video* (was: a themed group of videos), and the new word
> for that group is **Category**. Docs written before this date (ADR-0001…0005)
> and legacy code names (`ReelStrip`, `Reel Mark`, "Reel number") still use the
> old sense; read them through that lens until their entries below are updated
> by the Categories cutover. The linear film-roll strip and the curved carousel
> are retired: the page is Prelude → Title Plate → ReelIndex → Footer. Picks
> happen from the index's header tabs or the footer rows. Entries that describe
> strip/carousel-only behaviour (Film-roll Scroll, Intertitle, Layered Parallax
> trigger, Reel Mark zones) describe unwired code kept for history. Separately,
> the red taffy hero
> (ADR-0012/0013) is retired at ADR-0014, the **Theater Card** is retired
> at ADR-0015, and the Swiss poster is retired at ADR-0017 — "Hero" in
> pre-2026-11 docs means the opening screen's predecessor, and "Theater"
> means the retired Swiss poster. The opening screen is now the **Opening
> Card**.

**Archive** — the entire site: the collection of Frames organised into
**Categories**, each holding multiple **Reels** (videos). Browsing = pick a
Category (header tabs or footer rows) and scan its Reels in the vertical
**ReelIndex**. The archive opens on all Categories ("THE ARCHIVE").
Not a "gallery", not a "feed" — it is handpicked, not algorithmic.

**Category** — a curated thematic grouping of videos ("Design", "Music",
…). Picking one filters the ReelIndex to that group's Reels. Not a "genre
tag" on a ticket and not a playlist — it is the top-level taxonomy of the
Archive.

**Curator** — Hardeep Dilip Shetty, the person whose personal taste the archive
expresses. Every Curator's Note is in the curator's voice.

**Curator's Note** — the one-line reason a video was saved. Also rendered as
the **Pull-quote**: the P22 Parrish Roman italic quote block on the right side
of a Frame (below the frame on mobile). One text, two renderings — the data
field is `curatorNote`; do not introduce a separate "quote" concept.

**Frame** — the core unit: one Reel (video) presented as a Ticket (graded
thumbnail, overlapped title, credits row, genre tag, Pull-quote, WATCH ticket
stub). Twelve Frames in the sample archive, spread across the Categories.

**Reel** — one specific video: a single curated video in the Archive. A
Category holds multiple Reels; a Frame renders a Reel as a Ticket. (Before
2026-10-24 "Reel" meant the *group* now called a Category — see the note at
the top of this glossary.) Not a "clip" and not a "post" — the word carries
the film-reel metaphor for a single video.

**Intertitle** — the large typographic card ("REEL 01 — DESIGN") that opens a
Reel, styled after silent-film title cards.

**Catalog Number** — the curator-assigned permanent id of a Frame
(`DK-001`…). Assigned by a human, never derived at runtime; survives
reordering and CMS swaps. Rendered as ticket metadata, never overprinted on
the artwork.

**Duotone Grade** — the desaturated/warm CSS treatment applied to every
thumbnail so the whole archive reads as one film stock. Lifts on hover to
reveal original color. Do not apply per-video filters — one stock, everywhere.

**ReelIndex** — the uncut ticket sheet: one tall stub row per Reel (92–104px
on desktop), separated by dashed perforations and closed by a
`Scroll for more (N reels)` hint. Fixed grid tracks keep the `DK-###` code,
title, Curator's Note and Category tag aligned down the page. A fine-pointer
hover peeks a graded 16:9 thumbnail and widens the full-height category
spine. The section pins at `100dvh`: its solid header holds while a clipped
viewport shows only the list translating under it. Rows near the bottom of
that viewport blur and fade, sharpening as they move up and blurring again on
the way back. The header is a `1fr auto 1fr` grid, THE ARCHIVE left, the Reel
Mark dead centre, Category tabs right. Clicking a row opens that Reel's
Ticket in a centered dialog; there the picture and the WATCH stub are links
out to the Reel on YouTube (new tab), not an in-site player.
`ReelCarousel.tsx` stays in the tree unwired.

**Film-roll Scroll** — the signature scroll behaviour: velocity-driven
skew (±0.6°) and rotation (±0.25°) of the strip — film pulling through the
gate — easing to rest through power3 curves, then settling one Frame at a
time through the "gate" (settle-snap via Lenis on fine pointers; native CSS
snap on touch where Lenis stands down).

**Ticket** — the MUMO-style paper ticket card a Frame renders as. Desktop
wears the designed paper asset with the Reel's spine multiplied over the
baked stub; the artwork fills the body panel flush. Mobile keeps the compact
card. In the ReelIndex's centered dialog (`variant="modal"`) the card is cut
as one die-cut piece: the picture bleeds to the outer edge, round bites cut
both halves, and a dashed perforation marks the tear line. The surrounding
dialog plate is gone, so only the ticket floats. `TicketFrame.tsx` is the
only renderer.

**Layered Parallax** — inside a Ticket, the type layers slide a few pixels
against the paper as the card drifts past centre: title/credits 26px
counter-direction, quote 10px, poster and controls anchored. Driven by a
rAF window-scroll compute (not ScrollTrigger); p is 0 exactly when a card is
centered, so layers always settle flush against the baked perforations.
Rates are px of card offset (`data-parallax-rate`).

**Reel Mark** — the reel-sprite emblem (ADR-0005). Purely decorative: it
takes no input and never navigates. It is no longer fixed chrome: exactly
one bone-dressed instance is printed in the ReelIndex header's centre
column and scrolls with the page. The title plate carries its own crest in
the **colophon** (ADR-0015). The footer's **FLIP IT OVER** is the page's only
return-to-top control.

**Projector Hold** — the paused state while the Ticket dialog or the Watch
lightbox is open: grain and flicker freeze, scroll locks (Lenis stops; under
reduced motion the document itself locks). The nested lightbox inherits the
parent ticket's hold instead of releasing it on close.

**Intro Sequence** — the "threading the projector" animation that runs once per
session before the hero. A beam rises, the wordmark appears at its center,
then the intro slides out to reveal the hero. Click to skip.

**Opening Card** — the second screen, replacing ADR-0015's Swiss poster
(ADR-0017): a rounded card floating on a black stage, measured 1213 × 616
at 1366 × 768. A deep red type field (`#AB0000`, 55.5% of the card) over the
curated shoreline plate (44.5%, the asset's own 4.427 aspect); one line of
P22 Parrish Roman `DRISHYAKOSH` at 82.5% of the card width, thinned with a
hairline knockout of field red so its weight matches the reference; the
tagline `IF IT'S ON HERE. IT'S WORTH THE WATCH` under it; `CURATED TASTED` and
`ESTB. MMXXVI` in tone-on-tone serif in the top corners. Everything inside
scales in `cqw`. The card **rides over** the pinned intro (ADR-0018) on
desktop: the black stage climbs the intro while the card's printed type fades
in and the photo develops downward from the seam under a lifting black wash —
the photograph itself never fades. The card is solid the whole way (it is the
panel doing the covering). Then it **holds** for one viewport with 6px of
type/photo drift. No blank stage: the card is finished exactly as the stage
pins. Phones and reduced motion scroll normally — the intro there is taller
than the screen, and a pinned panel would bury its last lines. Reduced motion
is the finished card. Set in P22 Parrish Roman (the brand's only serif,
heavier than the reference's light Didone).

**Prelude** — the pre-hero introduction panel (ADR-0007): corner chrome
(site wordmark left, the page's one ARCHIVE shortcut right), a graded
curator portrait dead-centre with collage chrome, the curator's
introduction copy, and the **Threshold** beat. GSAP arrival beats on a
single master timeline; per-element scroll drift gives it depth while the
**Opening Card** covers it.

**Threshold** — the Prelude's last beat: "WELCOME TO", which resolves into the
black stage and the **Opening Card** that follows. It takes no scroll drift:
it holds at the bottom edge while the card's stage rides up over it.

**Sprockets** — *unwired (ADR-0008).* The photographed film strip that ran
down both viewport edges (desktop only, cut from
`public/film-strip@2x.avif`). Removed from the page: the rails, the
`--rail-w` token, and the edge-inset math built on it are gone; content now
runs edge-to-edge. The component file remains in the tree, ready to be
re-wired.

**Light Leak** — a subtle radial gradient that adds warmth to the hero and
intro. Static, not drifting.

**Aperture Cursor** — the custom cursor (center dot + ring) that contracts
over interactive elements. Hidden on fine pointers.

**Grain** — a constant 4% film wash over the whole viewport. Static; there is
no hover reveal (the layer takes no pointer input), and it is off on mobile.

## Style Guide

Visual treatment follows a professional film archive aesthetic:

- **Palette**: warm film-stock charcoal base (`oklch(0.148 0.009 65)`),
  cotton-paper text (`oklch(0.915 0.04 88)`), antique-gold accent
  (`oklch(0.775 0.13 78)`), all defined in oklch in `globals.css`. Four
  saturated category spines (signal red · gold · teal · terracotta rust) at
  one lightness so they read equally vivid; ticket shadows are a cooler
  black than the page so paper floats above the charcoal.
- **Typography**: P22 Parrish Roman for the Opening Card's wordmark, tagline
  and labels (ADR-0017); Unbounded for display elsewhere (intertitles, titles,
  loader — Maghfirea retired, ADR-0010), NeueBrucke for metadata, NB
  International for body, P22 Parrish for pull-quotes, Litterbox for
  handwriting. Nimbus Sans remains registered for the retired Swiss poster.
  Broadway and Caslon Antique are retired with the Theater Card (ADR-0014).
- **Transitions**: Subtle, purposeful — siena.film-inspired physics, but never distracting
- **Texture**: Grain (and formerly the sprocket rails, ADR-0008) is present but
  unobtrusive; texture enhances, not competes

See ADR-0004 for the visual direction and ADR-0005 for the current
navigation architecture (decorative mark, linear strip, drum removal).
