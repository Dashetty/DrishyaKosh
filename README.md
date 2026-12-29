# DrishyaKosh

**A personal archive of moving pictures. Handpicked, not algorithmic.**

Works in two places: a public editorial archive styled like an old cinema ticket sheet, and a private Curator Studio (`/studio`) for adding videos, writing notes, and processing thumbnails. Both share the same server data layer.

[![Next.js 16](https://img.shields.io/badge/Next.js-16-black.svg)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-149ECA.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6.svg)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20Storage-3ECF8E.svg)](https://supabase.com/)
[![Playwright](https://img.shields.io/badge/Playwright-56%20E2E%20tests-2EAD33.svg)](https://playwright.dev/)

---

## The 30-second version

Most video collections turn into endless grids or algorithm feeds. You save a link, forget why you cared, and never watch it again.

DrishyaKosh treats saved videos like a small film archive. Every video is a **Reel** grouped into a **Category**, printed as a die-cut cinema ticket with a short human note explaining why it earned a spot.

The project is built around three rules:

1. **Every Reel has a permanent catalog ID and a human note.** IDs (`DK-001`, `DK-002`, ...) come from a PostgreSQL sequence and are never reused. The database blocks publishing a Reel if its Curator's Note is empty.
2. **Motion is governed by explicit state machines, not scattered booleans.** Scroll detents, the loading gate, the ticket modal, and cursor cues each run through typed state transitions, and respect `prefers-reduced-motion`.
3. **The site runs anywhere.** Connect Supabase for live editing through `/studio`, or run it with zero environment variables and it falls back cleanly to local data in `src/data/videos.ts`.

## Measured results

Measured against the production Next.js build with Lighthouse, Axe, Node's built-in test runner, and Playwright:

| What is measured | Result |
|---|---|
| Lighthouse Accessibility (desktop & mobile) | **100 / 100** |
| Axe accessibility violations | **0** |
| Lighthouse Performance (desktop) | **82 / 100** |
| Initial asset transfer reduction (AVIF/WebP + `preload="none"`) | **~60% smaller** |
| Backend & state-machine unit tests (`pnpm run test:backend`) | **41** passing (16 suites) |
| Playwright end-to-end tests (`pnpm test`) | **56** tests across 7 specs |
| Lint & motion-hygiene warnings (`oxlint`, `eslint`, `stylelint`, `check:motion`) | **0** |

Reproduce the full check suite with `pnpm run verify`.

## What it looks like

The public site unfolds in four acts:

1. **Intro Sequence:** A once-per-session frame counter (`000` to `100`) driven by real loading signals (fonts, artwork, portrait, window load). Click, press Escape, or reload in the same session to skip straight to the page.
2. **Prelude & Movie Title Card:** A panoramic introduction with the curator portrait and a 6-strip curtain raiser that melts into a full-viewport darkroom title card (`DRISHYAKOSH` / `दृश्यकोश`).
3. **The ReelIndex:** A pinned vertical sheet of perforated ticket stubs with a 35mm film sprocket rail along the left edge. Filter by Category without scrolling, hover to peek a duotone-graded thumbnail, or click any row to open its die-cut Ticket modal with keyboard navigation and a direct link to YouTube.
4. **Cinema Marquee Footer:** A layered theater marquee with live acrylic rail tiles, a Surprise Ticket picker, and a Rewind to Top control.

Behind the scenes, `/studio` gives the curator a protected admin workspace to create drafts, fetch YouTube metadata, upload or convert thumbnails to `1280x720` WebP, reorder Reels, and publish changes straight to the cached archive.

## How it works

```mermaid
flowchart TB
    A[Public Visitor] --> B[Next.js App Router<br/>Server Components + Tag Cache]
    C[Curator at /studio] --> D[Studio Auth & Rate Limiter<br/>scrypt + HMAC Cookie + Postgres RPC]

    D --> E[Server Actions & API Routes<br/>Zod Validation + Sharp WebP Pipeline]
    B --> F[Server Data Access Layer<br/>src/lib/server/archive.ts]
    E --> F

    F -->|Configured| G[(Supabase PostgreSQL<br/>Reels, Categories, Rate Limits)]
    F -->|Thumbnails| H[(Supabase Storage<br/>WebP Bucket)]
    F -->|No DB env vars| I[Local Fallback<br/>src/data/videos.ts]
```

Four ideas do the real work:

- **One server data layer with a safe fallback.** Public reads go through `unstable_cache` with tag-based revalidation (`archive`). If Supabase env vars are missing, the archive still renders from local data so local development never breaks.
- **Database rules back up app rules.** Zod validates every form submission on the server, and PostgreSQL `CHECK` constraints enforce the exact same invariants (valid YouTube IDs, `DK-###` catalog format, non-empty Curator's Note before publishing).
- **Explicit state machines over fragile flags.** Eight small, pure state machines (`scrollStateMachine`, `loaderStateMachine`, `reelStateMachines`, and component machines) handle scroll catches, modal close races, drag-to-snap physics, and thumbnail fallbacks. Because they are pure functions, they are unit-tested without a browser.
- **Projector Hold keeps layers in sync.** Opening the Ticket modal freezes background film grain and marquee animations, locks Lenis scrolling (or the document scrollbar under reduced motion), and returns focus cleanly on close.

## Curator Studio (`/studio`)

| Capability | How it works |
|---|---|
| Passphrase sign-in | Salted `scrypt` hashing + `timingSafeEqual` verification + signed 7-day HTTP-only cookie |
| Brute-force protection | Atomic PostgreSQL RPC (`5` attempts per `15` minutes); degrades to a bounded in-memory limiter if DB is unreachable |
| YouTube lookup | `POST /api/studio/youtube` checks YouTube oEmbed and extracts valid 11-character video IDs |
| Thumbnail pipeline | `POST /api/studio/thumbnails` inspects magic bytes (blocks disguised HTML/SVG), resizes to `1280x720` WebP with Sharp, and uploads to Supabase Storage (4 MB cap) |
| Publishing workflow | `draft`, `published`, and `archived` states with drag/button reordering and instant cache revalidation |

## Quick start

Run the archive locally with zero configuration (uses the built-in local dataset):

```bash
git clone git@github.com:Dashetty/DrishyaKosh.git
cd DrishyaKosh

pnpm install
pnpm dev        # http://localhost:3000
```

To enable Supabase and the `/studio` admin CMS:

```bash
cp .env.example .env.local
```

1. Fill in your Supabase URL, Secret key (`sb_secret_...`), and Studio session secret (`openssl rand -hex 32`).
2. Run `supabase/0001_init.sql` once in the Supabase SQL Editor (it is idempotent and safe to re-run).
3. Restart `pnpm dev` and open `http://localhost:3000/studio`.

## How this is tested

Run the unit tests (no browser, no database needed):

```bash
pnpm run test:backend
```

Run the Playwright end-to-end suite (starts the dev server automatically):

```bash
pnpm test
```

Run the full verification gate (type-check, oxlint, eslint, stylelint, motion hygiene, backend unit tests, production build, and motion telemetry):

```bash
pnpm run verify
```

What the suite checks:

- **41 Node unit tests:** state-machine transitions, scroll-catch edge cases, salted `scrypt` and HMAC token crypto, rate-limit lockout windows, Sharp WebP conversion, magic-byte MIME rejection, Zod schemas, and Postgres error mapping.
- **56 Playwright tests across 7 specs:** ReelIndex filtering and pinning, scroll detents, Ticket modal focus/scroll locks, flash detection on load, motion telemetry, state-machine invariants, and backend health/studio routes. Tests wait on the real `Intro Gate` event instead of fixed timers.
- **Static motion hygiene (`scripts/check-motion-hygiene.mjs`):** zero-dependency AST/source check that catches missing GSAP/Lenis cleanups and accidental Lenis imports in server metadata files.

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` / `pnpm build` | Local dev server / production build |
| `pnpm run verify` | Full check: types, 3 linters, motion hygiene, unit tests, build, telemetry |
| `pnpm run test:backend` | 41 fast Node unit tests (`src/lib/backend/__tests__/`) |
| `pnpm test` | 56 Playwright browser tests across desktop and mobile projects |
| `pnpm run verify:videos` | Checks every YouTube ID against YouTube oEmbed (standalone, never runs during build) |
| `pnpm run make:og` | Regenerates `public/og.jpg` (1200x630 duotone still + wordmark) |
| `pnpm run audit:a11y` / `audit:perf` | Runs Axe accessibility CLI and headless Lighthouse |

## Configuration

Settings live in `.env.local` (never committed). All variables are optional if you only want to run the public archive with local data.

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | (none) | Supabase project URL |
| `SUPABASE_SECRET_KEY` | (none) | Server-only Supabase secret key (`sb_secret_...`) |
| `SUPABASE_THUMBNAIL_BUCKET` | `thumbnails` | Public Supabase Storage bucket for processed WebP thumbnails |
| `STUDIO_SESSION_SECRET` | (none) | 32+ character secret used to sign `/studio` session cookies |
| `STUDIO_PASSPHRASE` | (none) | Plain passphrase for `/studio` (compared in constant time) |
| `STUDIO_PASSPHRASE_HASH` | (none) | Optional pre-hashed `scrypt$salt$hash` alternative to `STUDIO_PASSPHRASE` |

## Decisions worth asking about

- **Explicit state machines instead of `useState` flags.** Rapid keyboard navigation, modal open/close races, and upward wheel inertia at the top of the pinned archive caused subtle glitches when tracked with loose booleans. Moving those flows into 8 pure state machines made transitions deterministic and testable in milliseconds with Node.
- **Database-backed rate limiting for serverless.** In-memory counters reset across serverless instances. Storing login attempts behind an atomic PostgreSQL RPC keeps brute-force limits consistent across instances, while falling back to a bounded in-memory limiter if the DB is unavailable.
- **Real paper and film textures over SVG noise filters.** Full-screen animated `<feTurbulence>` filters hurt frame pacing. Replacing them with pre-baked Texturelabs WebP overlays (`paper-tooth`, `film-dust-hero`, `film-grain-tile`, `stamp-ink-mask`) cut GPU overhead and gave a more authentic print look.
- **Permanent catalog numbers (`DK-001+`).** Catalog IDs are assigned once from a Postgres sequence and never recalculated from array index. Reordering a Category or swapping data sources never breaks a Reel's ID.
- **Desktop-only Lenis and strict reduced-motion parity.** Touch devices use native scrolling, and users with `prefers-reduced-motion` skip Lenis, the intro animation, and the hero video completely (rendering a static darkroom poster instead) while keeping full archive navigation.
- **Retiring ideas cleanly.** Earlier experiments (a 3D Drum carousel, edge film-strip rails, an embedded video player, and a floating red hero card) were removed rather than left behind dead feature flags. Their history and reasons live in `docs/adr/`.

## Project structure

```
DrishyaKosh/
├── src/
│   ├── app/
│   │   ├── (archive)/              # Public archive entry page
│   │   ├── studio/                 # Protected Curator Studio UI & Server Actions
│   │   └── api/                    # Health check, YouTube lookup, thumbnail upload
│   ├── components/                 # LoadingScreen, Prelude, TitleCard, ReelIndex, TicketDialog, Footer
│   ├── data/videos.ts              # Local fallback dataset
│   └── lib/
│       ├── *StateMachine*.ts       # Pure state machines (scroll, loader, ticket, drag, filter)
│       ├── smooth-scroll.tsx       # Desktop Lenis + GSAP ScrollTrigger bridge
│       ├── backend/                # Crypto, Zod validation, Sharp thumbnails, unit tests
│       └── server/                 # Server-only Supabase DAL, caching, session, rate limiting
├── supabase/0001_init.sql          # Full PostgreSQL schema, constraints, indexes, triggers, RPCs
├── tests/                          # 56 Playwright E2E tests across 7 specs
├── scripts/                        # Motion hygiene check, YouTube verifier, OG image builder
├── docs/adr/                       # Architecture Decision Records
└── CONTEXT.md                      # Domain glossary and current working state
```

## Limitations

- **Desktop-first experience.** The full editorial scroll and ticket-sheet experience is built for desktop viewports. Mobile currently shows a dedicated Hairline work-in-progress screen while the mobile layout is being designed.
- **Single-curator auth.** `/studio` uses one shared passphrase (or scrypt hash) rather than multi-user accounts or role-based permissions.
- **External YouTube playback.** Clicking a Ticket's picture or `WATCH ON YOUTUBE` opens YouTube in a new tab instead of embedding a player on-site (intentional choice to keep the archive lightweight and avoid iframe tracking scripts).
- **Placeholder notes in local data.** The sample Curator's Notes in `src/data/videos.ts` are placeholders until replaced via `/studio` or direct edits.
