# DrishyaKosh — Domain Glossary

Terms of art for the archive. Use these exact words in issues, code names, and
copy; do not drift to synonyms.

## Glossary

> **Terminology change (2026-10-24)** — approved by the Curator: **Reel** now
> means *one specific video* (was: a themed group of videos), and the new word
> for that group is **Category**. Docs written before this date and legacy code
> names (`ReelStrip`, `Reel Mark`, "Reel number") still use the old sense; read
> them through that lens. The linear film-roll strip, the curved carousel and
> the Drum are retired: the page is Prelude → Opening Card → ReelIndex → Footer.
> Picks happen from the index's header tabs. Entries that
> describe strip/carousel-only behaviour (Film-roll Scroll, Intertitle, Layered
> Parallax trigger, Reel Mark zones) describe code that no longer exists; the
> components were deleted in `347677d`. Read them as history only.
> Separately, the opening screen has been rebuilt twice: the red taffy hero, then
> a theater card, then a Swiss poster, and now the **Opening Card**. "Hero" in
> pre-2026-11 docs means the opening screen's predecessor, and "Theater" means
> the retired stage card. The old ADRs for those screens are deleted; ADR-0020
> records what they were and why each was dropped.

**Archive** — the entire site: the collection of Frames organised into
**Categories**, each holding multiple **Reels** (videos). Browsing = pick a
Category (header tabs) and scan its Reels in the vertical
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
The `ReelCarousel.tsx` file this replaced was deleted in `347677d`.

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
column and scrolls with the page. The retired title plate carried its own crest in
the **colophon**. The footer closes with the colophon line only (FLIP IT OVER
and GET THE REEL were retired).

**Projector Hold** — the paused state while the Ticket dialog or the Watch
lightbox is open: grain and flicker freeze, scroll locks (Lenis stops; under
reduced motion the document itself locks). The nested lightbox inherits the
parent ticket's hold instead of releasing it on close.

**Intro Sequence** — the once-per-session opening animation, rendered by
`LoadingScreen` (plan 008). It is a loading screen, not a title beat: the
treasure-chest mark develops on the landing ground, its ring filling, under
the Devanagari caption दृश्यकोश, while a three-column frame counter rolls
`000` → `100` from real loading signals (fonts, loader art, the curator
portrait, window load). The counter never runs ahead of a signal that has not
arrived, and never waits past its cap: 1.2s minimum (0.6s on save-data/2g)
and 2.8s cap (1.6s lean). A beat on `100` lets the number be read, then the
counter drops and the ink lifts, so the **Prelude** is already moving
underneath. It settles in place — it no longer flies to the Reel Mark (plan
008's FLIP is retired with the fixed mark).
Click anywhere, the SKIP button, or Escape ends it at once; the page behind
stays `inert` until it hands over. Skipped entirely under reduced motion, and
never replayed inside the same browsing session (see **Intro Gate**). The
code, the plan files and this entry name the same thing — `LoadingScreen`
(component) and **Intro Sequence** (the event) are not two different beats.

**Opening Card** — the second screen, replacing the Swiss poster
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

**Intro Gate** — the hand-over contract between the **Intro Sequence** and
every landing animation (`src/lib/introGate.ts`). While the intro runs,
`html.intro-pending` is set and the page is locked; the intro drops the class
and fires `dk:intro:done` as its exit begins. Consumers call `onIntroDone`
and start then, instead of guessing a duration. On a session **replay** (a
later load in the same session) or under reduced motion, the class is never
set, so every waiting animation starts at once and no intro plays. The test
harness waits on this gate too, never on a clock.

**Threshold** — the Prelude's last beat: "WELCOME TO", which resolves into the
black stage and the **Opening Card** that follows. It takes no scroll drift:
it holds at the bottom edge while the card's stage rides up over it.

**Sprockets** — *retired (ADR-0008), deleted.* The photographed film strip that ran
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

- **Palette**: deep oxblood film stock at three exposures along OKLCH hue 14deg
  (`--color-landing` maroon, `--color-ink-2` raised surface, `--color-ink`
  archive ground), a unified Crisp Alabaster neutral text ramp along hue 55deg
  (`--color-bone`, `--color-bone-dim`, `--color-smoke`), and antique-gold
  accents (`--color-amber`, `--color-hand-mark`), all defined in oklch in
  `globals.css` (ADR-0022). The token names are the reference, not copied
  values. Category spines use an eight-slot harmonized editorial print ink
  palette (`--color-cat-01` through `--color-cat-08` in `reelTokens.ts`) so
  Categories stay distinct without clashing as the Archive grows; ticket shadows
  are a cooler black than the page so paper floats above the oxblood ground.
- **Typography**: P22 Parrish Roman for the Opening Card's wordmark, tagline
  and labels (ADR-0017); Unbounded for display elsewhere (intertitles, titles,
  loader — Maghfirea retired, ADR-0010), NeueBrucke for metadata, NB
  International for body, P22 Parrish for pull-quotes, Litterbox for
  handwriting. Nimbus Sans remains registered for the retired Swiss poster.
  Broadway and Caslon Antique are retired with the theater card.
- **Transitions**: Subtle, purposeful — siena.film-inspired physics, but never distracting
- **Texture**: Grain (and formerly the sprocket rails, ADR-0008) is present but
  unobtrusive; texture enhances, not competes

See ADR-0020 for the visual direction and ADR-0005 for why the mark is
decorative and the archive linear. The ADRs for the retired drum, rail, hero and
title screens are deleted; ADR-0016 and ADR-0020 keep what each one did and why
it went.
