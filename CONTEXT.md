# DrishyaKosh — Domain Glossary

Terms of art for the archive. Use these exact words in issues, code names, and
copy; do not drift to synonyms.

## Glossary

> **Terminology change (2026-10-24)** — approved by the Curator: **Reel** now
> means *one specific video* (was: a themed group of videos), and the new word
> for that group is **Category**. Docs written before this date and legacy code
> names (`ReelStrip`, `Reel Mark`, "Reel number") still use the old sense; read
> them through that lens. The linear film-roll strip, the curved carousel and
> the Drum are retired: the page is Prelude → Movie Title Card → ReelIndex → Footer.
> Picks happen from the index's header tabs. Entries that
> describe strip/carousel-only behaviour (Film-roll Scroll, Intertitle, Layered
> Parallax trigger, Reel Mark zones) describe code that no longer exists; the
> components were deleted in `347677d`. Read them as history only.
> Separately, the opening screen has been rebuilt several times: the red taffy
> hero, a theater card, a Swiss poster, a floating red opening card, and now the
> **Movie Title Card** (ADR-0023). "Hero" in pre-2026-11 docs means the opening
> screen's predecessor, and "Theater" means the retired stage card. The old ADRs
> for those screens are deleted; ADR-0020 and ADR-0023 record what they were and
> why each was dropped.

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
on desktop), separated by dashed perforations and closed by an
`End of archive · N reels` tail-leader flanked by hairline rules. Fixed grid
tracks keep the `DK-###` code, title, Curator's Note and Category tag aligned
down the page. A 35mm sprocket rail sliced from Texturelabs `Film 187`
(`public/archive/film-sprocket-mask.webp`) runs continuously down the left edge
in each Category's editorial ink, paired with a soft horizontal gradient wash
across the catalog code. A fine-pointer hover peeks a graded 16:9 thumbnail and
widens the sprocket rail. The section pins at `100dvh`: its solid header holds
while a clipped viewport shows only the list translating under it. Rows near the
bottom of that viewport soften with subtle optical blur, vertical depth
compression, and a curved darkroom vignette, sharpening as they move up. The
header is a `1fr auto 1fr` grid, THE ARCHIVE left, the Reel Mark dead centre,
Category tabs right. Clicking a row opens that Reel's Ticket in a centered
dialog (`TicketDialog.tsx`, lazy-loaded) with a frosted projector transport deck
(`PREV`, `XX / NN`, `NEXT`, and keyboard hint); the picture and WATCH button are
links out to YouTube (new tab), not an in-site player. The `ReelCarousel.tsx` file
this replaced was deleted in `347677d`.

**Film-roll Scroll** — the signature scroll behaviour: velocity-driven
skew (±0.6°) and rotation (±0.25°) of the strip — film pulling through the
gate — easing to rest through power3 curves, then settling one Frame at a
time through the "gate" (settle-snap via Lenis on fine pointers; native CSS
snap on touch where Lenis stands down).

**Ticket** — the 80s/90s die-cut paper cinema ticket a Frame renders as inside
the ReelIndex centered dialog (`TicketFrame.tsx`), unified across all 5 track
slots via `interactive`. Desktop renders one horizontal die-cut piece (`57%`
video / `43%` cream stub): the picture bleeds to the outer edge on the left,
round bites cut both halves, a dashed perforation marks the tear line, and the
cream archival paper stub on the right carries the curator take, metadata,
spine perforation ticks, the vertical Category spine, and a full-width solid-ink
`WATCH ON YOUTUBE` button. Hovering `WATCH ON YOUTUBE` gently hinges the right
stub along the perforation. Mobile renders a vertical die-cut cream paper ticket
(photo on top, horizontal tear seam, cream paper stub below). The surrounding
dialog plate is gone, so only the ticket floats.

**Layered Parallax** — inside a Ticket, the type layers slide a few pixels
against the paper as the card drifts past centre: title/credits 26px
counter-direction, quote 10px, poster and controls anchored. Driven by a
rAF window-scroll compute (not ScrollTrigger); p is 0 exactly when a card is
centered, so layers always settle flush against the baked perforations.
Rates are px of card offset (`data-parallax-rate`).

**Reel Mark** — the reel-sprite emblem (ADR-0005). Purely decorative: it
takes no input and never navigates. It is no longer fixed chrome: exactly
one bone-dressed instance with class `.reel-mark` is printed in the ReelIndex
header's centre column and scrolls with the page. Act IV (`Footer.tsx`) renders
a photorealistic 3-layer cinema marquee (`public/footer/marquee-plate.webp`)
crowned by an Option B brass crest holding the emblem (`.mq-mark`), live HTML
tiles aligned onto the photographed acrylic rails (`NOW SHOWING`, `COME BACK
FOR`, `THE NEXT SHOW`, plus sweeping crimson `DrishyaKosh` / `दृश्यकोश` on the
right glass bay), warm under-canopy downlight controls (`Surprise Ticket`,
`Rewind to Top`, GitHub profile link `https://github.com/Dashetty`), and the
colophon line (`FLIP IT OVER` and `GET THE REEL` were retired).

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

**Movie Title Card** — the second screen, replacing the floating red opening
card (ADR-0023): a full-viewport (`100svh`) darkroom projection stage that melts
seamlessly out of the `#3b0f16` maroon Prelude and into the `#180507` oxblood
Archive via an auto-playing circular projector iris reveal (no `WELCOME TO`
stop). Behind a locked Minimal Lockup in Crisp Alabaster Unbounded
(`DRISHYAKOSH`), an overlapping gold `Curated` stamp, a tightly grouped
subtitle, a symmetric `20` + Reel Mark + `26` seal, and the tagline `IF IT'S ON
HERE, IT'S WORTH THE WATCH`, a muted 24-frame crimson-black montage
(`public/hero/title-reel.mp4`) snap-cuts cleanly across frozen still frames.
`IntersectionObserver` pauses decode when scrolled offscreen, and reduced motion
renders a single static darkroom poster (`public/hero/title-reel-poster.webp`)
with no video.

**Prelude** — the pre-hero introduction panel (ADR-0007): corner chrome
(site wordmark left, the page's one ARCHIVE shortcut right), a graded
curator portrait dead-centre with viewfinder frame, the curator's
introduction copy, and the **Threshold** beat (`WELCOME TO`). GSAP arrival beats
run on a single master timeline; per-element scroll drift gives it depth as it
melts directly into the **Movie Title Card** below.

**Intro Gate** — the hand-over contract between the **Intro Sequence** and
every landing animation (`src/lib/introGate.ts`). While the intro runs,
`html.intro-pending` is set and the page is locked; the intro drops the class
and fires `dk:intro:done` as its exit begins. Consumers call `onIntroDone`
and start then, instead of guessing a duration. On a session **replay** (a
later load in the same session) or under reduced motion, the class is never
set, so every waiting animation starts at once and no intro plays. The test
harness waits on this gate too, never on a clock.

**Threshold** — the Prelude's last beat: "WELCOME TO", which melts seamlessly
into the maroon-to-oxblood **Movie Title Card** that follows.

**Sprockets** — *retired (ADR-0008), deleted.* The photographed film strip that ran
down both viewport edges (desktop only, cut from
`public/film-strip@2x.avif`). Removed from the page: the rails, the
`--rail-w` token, and the edge-inset math built on it are gone; content now
runs edge-to-edge. The component file remains in the tree, ready to be
re-wired.

**Light Leak** — a subtle radial gradient that adds warmth to the hero and
intro. Static, not drifting.

**Aperture Cursor** — the custom cursor (center dot + ring) that contracts
over interactive elements on fine pointers. When pushing upward at the top of
the pinned Archive (`DK-001`), `smooth-scroll.tsx` drives a 4-step segmented
`TITLE CARD` exit cue popover beside the cursor (`1/4` through `4/4`) before
releasing smoothly back to the Movie Title Card.

**Grain** — real Texturelabs WebP textures in `public/textures/` replacing
synthetic SVG noise: `paper-tooth.webp` (cotton cardstock across Prelude, Hero
top fade, Archive, and Footer), `film-dust-hero.webp` (static dust and fine
scratches screened over the Hero montage), `film-grain-tile.webp` (animated
global micro-grain overlay in `Grain.tsx`, off on mobile), and
`stamp-ink-mask.webp` (distressed rubber-ink mask on `दृश्यकोश` and `ADMIT
ONE` stamps).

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
- **Typography**: Unbounded for display (Movie Title Card wordmark, Archive
  titles, loader — Maghfirea retired, ADR-0010), NeueBrucke for metadata, NB
  International for body, P22 Parrish Roman for pull-quotes and Curator's Notes,
  Litterbox for handwriting, and Brahmos Devanagari for `दृश्यकोश`.
- **Transitions**: Subtle, purposeful — siena.film-inspired physics, but never distracting
- **Texture**: Grain (and formerly the sprocket rails, ADR-0008) is present but
  unobtrusive; texture enhances, not competes

See ADR-0020 for the visual direction and ADR-0005 for why the mark is
decorative and the archive linear. The ADRs for the retired drum, rail, hero and
title screens are deleted; ADR-0016 and ADR-0020 keep what each one did and why
it went.

## Current Working State

- **Landed on `main` (through `47d7fde`)**:
  - Core architecture through `c8fbb3e`: Deep Oxblood / Crisp Alabaster palette & System 1 inks (ADR-0022), Movie Title Card Hero (ADR-0023), Supabase DAL & `/studio` admin (ADR-0024), 5-slot die-cut Ticket modal with Projector Gate 3D perspective focus glide, panoramic Prelude with hover Archive shortcut cue & 6-strip cinema-roll curtain raiser, Lenis scroll detents with Slide 3 → closed Iris landing hold & 4-step exit cue, Texturelabs textures, and Act IV 3-layer cinema marquee footer.
  - Hardening & performance pass (`680afa6`, `a1d6d73`): 8 explicit state machines (`scrollStateMachine.ts`, `loaderStateMachine.ts`, `reelStateMachines.ts`, Prelude/Cursor/TicketFrame/WordsStagger/StudioDashboard), 60% smaller initial transfer (`mark-treasure.png`, `curator-portrait-672.{avif,webp}`, `preload="none"` hero video, font/logo preloads), offscreen Footer pause, quantized `ReelIndex` scroll loop, memoized Studio forms, 100/100 Lighthouse Accessibility (0 Axe violations), 0 lint/motion warnings, `supabase/0001_init.sql` index/trigger (applied in Supabase), phone-sized assets (`360`/`640`), subsetted `Unbounded-Variable.woff2`, desktop-only Lenis, lazy-loaded `TicketDialog.tsx` split from `ReelIndex.tsx`, and a 4 MB upload cap in `/studio`.
  - Analytics & mobile Archive (`71d446d`, `3219bfd`, updated): Vercel Speed Insights and Vercel Analytics installed; the temporary mobile WIP gate (`MobileDesktopNotice` / `MobileWipHairline`) is removed and the Public Archive (Loader, horizontal Prelude, Title Card, sticky ReelIndex with horizontal scrollable Category tabs, vertical die-cut Ticket dialog with PREV/NEXT/Close controls, and cropped marquee Footer) now supports phones (`375px–767px`) and small tablets (`768px–1023px`) while `/studio` remains desktop-focused.
  - Polish & docs cleanup (`f19ac5a`–`47d7fde`): Prelude curtain/cue polish, Iris scroll stop, unified 57/43 Ticket, custom animated icons (`Icons.tsx`), and README/repo cleanup (`plans/` and `Inspo/` removed from git tracking).
- **Local-only / gitignored files (do not stage)**: `.agents/skills/*`,
  `skills-lock.json`, `Inspo/*`, `plans/*`.
- **Workflow rule**: run only the affected Playwright spec during fast UI
  tweaks; save the full Playwright suite (`pnpm test`) for before commits.
- **Pre-launch checklist**:
  1. Run `pnpm run verify:videos` to confirm all YouTube IDs are live.
  2. Generate `public/og.jpg` (`pnpm run make:og`) and wire Open Graph metadata.
