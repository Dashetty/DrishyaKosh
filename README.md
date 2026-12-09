# DrishyaKosh

**A personal archive of moving pictures — handpicked, not algorithmic.**

A curated film archive presented with the quiet confidence of a professional portfolio. Every video is a **Frame** (graded thumbnail with curator's note); frames are grouped into themed **Reels** that open on an **Intertitle** like a silent-film title card. The experience unfolds in three acts:

1. **The Intro** — a brief "threading the projector" sequence that signals the start of the film
2. **The Curator's Portrait** — the hero section introducing Hardeep Dilip Shetty and the archive's purpose
3. **The Projection** — the Drum stage where frames roll through the gate with cinematic physics

Stack: Next.js (App Router) · React · TypeScript · GSAP + ScrollTrigger · Lenis · Tailwind v4. No UI component libraries (BeUI is an approved copy-paste source for later motion primitives — see below).

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm build      # production build
```

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` / `pnpm build` | dev server / production build |
| `pnpm verify:videos` | checks every `youtubeId` in `src/data/videos.ts` against YouTube's oEmbed endpoint. **Standalone — never part of the build.** |
| `pnpm make:og` | regenerates `public/og.jpg` (1200×630 duotone-graded still + wordmark). One-off, run manually. |

## Fonts

The faces live in `public/fonts/` as woff2, loaded via `@font-face`
(`swap` for text faces, `block` for the display and handwriting faces so
their large glyph walls never flash):

| Face | Role |
|---|---|
| Unbounded (variable, wght 200–900) | wordmark + display: intertitles, kinetic titles, loader, prelude chrome — never body text (ADR-0010; Maghfirea retired) |
| NeueBrucke | metadata: catalog numbers, credits rows, tags, buttons |
| NB International | body: notes, nav, durations |
| P22 Parrish Roman | curator's pull-quote (italic face registered against the same file) |
| Litterbox ICG | handwritten tags |

## Data

`src/data/videos.ts` holds the archive: `{ id, youtubeId, title, creator,
year, genre, category, duration, curatorNote, catalogNumber }` plus a
`categories` array. Words per the 2026-10-24 terminology change (ADR-0006):
**Reel = one video, Category = thematic group**. Structured for a future CMS
swap — replace the array's source with a fetch, keep the shape.

**The curator's notes are placeholders**, written to keep frames legible
during the build. They are the soul of the site — replace each one in
`videos.ts` (clearly marked at the top of the file).

## Behaviour notes

- **The ReelIndex** (ADR-0016): the archive is one vertical sheet of perforated
  ticket stubs, pinned for a viewport. The header holds while only the list
  translates; rows blur in the bottom of the viewport and sharpen as they move
  up. Header tabs and footer rows filter by Category without scrolling. A row
  opens that Reel's Ticket in a centered dialog, where the picture and the
  WATCH stub link out to the Reel on YouTube in a new tab (ADR-0019).
- **Motion**: one Lenis instance (`lerp: 0.09`) owns the page scroll and feeds
  ScrollTrigger; every pin, scrub and blur reads from it.
- **Reduced motion**: Lenis is never built, so scrolling is native. The pin and
  the list movement stay; the blur is dropped.
- **Projector hold**: while the Ticket dialog is open the site holds — grain and
  flicker pause, and scroll locks (Lenis stops; under reduced motion the
  document locks and reserves the scrollbar gutter).
- **The intro**: a frame counter climbs from real loading signals, once per
  session. A reload goes straight to the page (see **Intro Gate** in
  `CONTEXT.md`).
- **Retired**: the Drum carousel, the Rail, the HUD, settle-snap and the
  embedded watch modal. Their components are deleted and their ADRs with them;
  ADR-0016 and ADR-0020 record what they did and why they went.
- Verify all of the above: `pnpm test` — Playwright, which starts the dev server
  itself. Headless, no screenshots.

## Decisions log

- BeUI (beui.dev) approved as a **copy-paste source only** (via shadcn CLI,
  imported per-component) for three named primitives when needed: Morphing
  Modal (watch lightbox), text reveal (loader), magnetic button (WATCH CTA).
  Never a blanket dependency.
- Domain vocabulary: `CONTEXT.md`. Decisions: `docs/adr/`.
