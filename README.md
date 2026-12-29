# DrishyaKosh (दृश्यकोश)

**Drishya = Eye. Kosh = Treasure. My curated collection of YouTube videos, handpicked instead of left to the algorithm.**

Next time you sit down to watch something and do not know what to watch, open DrishyaKosh instead of scrolling your YouTube home feed. Every pick is there for a reason, with a short note on why it is worth your time.

[![Next.js 16](https://img.shields.io/badge/Next.js-16-black.svg)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-149ECA.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6.svg)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20Storage-3ECF8E.svg)](https://supabase.com/)
[![Playwright](https://img.shields.io/badge/Playwright-56%20E2E%20tests-2EAD33.svg)](https://playwright.dev/)

> [!NOTE]
> **Mobile compatibility is Work in Progress.** The full interactive experience is built for desktop right now. Mobile visitors currently see a dedicated WIP screen while mobile support is being built.

![DrishyaKosh Movie Title Card](docs/screenshots/title-card.webp)

---

## The 30-second version

Everyone has had that moment: you sit down to eat or unwind, open YouTube, scroll for twenty minutes, and still have nothing good to watch.

DrishyaKosh solves that. It is my personal treasure chest of the best YouTube videos I have found across design, music, cinema, and short films. Every video is a **Reel** grouped into a **Category**, printed like a die-cut cinema ticket with my note on why it made the cut.

Three rules hold it together:

1. **If it is on here, it is worth the watch.** Every Reel gets a permanent catalog ID (`DK-001`, `DK-002`, ...) from a PostgreSQL sequence and a human Curator's Note. The database blocks publishing a Reel without a note.
2. **Smooth motion without fragile flags.** Scroll detents, the loading gate, the ticket modal, and cursor cues run on 8 explicit state machines and respect `prefers-reduced-motion`.
3. **Runs anywhere.** Connect Supabase to manage videos through the private `/studio` dashboard, or run with zero env vars and it falls back cleanly to local data in `src/data/videos.ts`.

## What it looks like

**The Prelude:** A short intro before the curtain rises, with a shortcut straight to the archive.

![DrishyaKosh Prelude](docs/screenshots/prelude.webp)

**The Archive (ReelIndex):** A pinned vertical sheet of perforated ticket stubs with a 35mm film sprocket rail. Filter by Category without losing your place, hover to peek a duotone thumbnail, or click any row to inspect the video.

![DrishyaKosh ReelIndex](docs/screenshots/reel-index.webp)

**The Die-Cut Ticket Modal:** Click any Reel to open a 57/43 paper ticket with my take, metadata, keyboard navigation (`PREV` / `NEXT` / `Esc`), and a `WATCH ON YOUTUBE` button.

![DrishyaKosh Ticket Modal](docs/screenshots/ticket-modal.webp)

**The Cinema Marquee Footer:** A layered theater marquee with a `Surprise Ticket` picker for when you still cannot decide, plus a `Rewind to Top` button.

![DrishyaKosh Cinema Marquee Footer](docs/screenshots/footer-marquee.webp)

## Measured results

| What is measured | Result |
|---|---|
| Lighthouse Accessibility (desktop & mobile) | **100 / 100** |
| Axe accessibility violations | **0** |
| Lighthouse Performance (desktop) | **82 / 100** |
| Initial asset transfer reduction (AVIF/WebP + `preload="none"`) | **~60% smaller** |
| Backend & state-machine unit tests (`pnpm run test:backend`) | **41** passing |
| Playwright end-to-end tests (`pnpm test`) | **56** tests across 7 specs |
| Lint & motion-hygiene warnings | **0** |

Run the full check suite with `pnpm run verify`.

## Quick start

Run locally with zero configuration (uses the built-in local dataset):

```bash
git clone git@github.com:Dashetty/DrishyaKosh.git
cd DrishyaKosh

pnpm install
pnpm dev        # http://localhost:3000
```

To enable Supabase and the private `/studio` Curator Dashboard:

```bash
cp .env.example .env.local
```

1. Fill in your Supabase URL, Secret key (`sb_secret_...`), and Studio session secret (`openssl rand -hex 32`).
2. Run `supabase/0001_init.sql` once in the Supabase SQL Editor (safe to re-run).
3. Restart `pnpm dev` and open `http://localhost:3000/studio`.

## Curator Studio (`/studio`)

| Feature | How it is built |
|---|---|
| Sign-in | Salted `scrypt` hashing + `timingSafeEqual` check + signed 7-day HTTP-only cookie |
| Rate limiting | Atomic PostgreSQL RPC (`5` attempts per `15` minutes) with in-memory fallback |
| YouTube lookup | `POST /api/studio/youtube` verifies YouTube oEmbed and extracts 11-character IDs |
| Thumbnails | `POST /api/studio/thumbnails` checks magic bytes, converts to `1280x720` WebP via Sharp, uploads to Supabase Storage (4 MB cap) |
| Publishing | `draft`, `published`, and `archived` states with reordering and instant cache revalidation |

## Testing

```bash
pnpm run test:backend   # 41 Node unit tests (state machines, crypto, validation, Sharp, rate limits)
pnpm test               # 56 Playwright E2E tests (filtering, scroll detents, modal lock, flash & telemetry)
pnpm run verify         # Type-check, oxlint, eslint, stylelint, motion hygiene, unit tests, build, telemetry
```

## Configuration

All variables are optional if you only want to run the public archive with local data.

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | (none) | Supabase project URL |
| `SUPABASE_SECRET_KEY` | (none) | Server-only Supabase secret key (`sb_secret_...`) |
| `SUPABASE_THUMBNAIL_BUCKET` | `thumbnails` | Public Supabase Storage bucket for WebP thumbnails |
| `STUDIO_SESSION_SECRET` | (none) | 32+ character secret for `/studio` session cookies |
| `STUDIO_PASSPHRASE` | (none) | Plain passphrase for `/studio` |
| `STUDIO_PASSPHRASE_HASH` | (none) | Optional pre-hashed `scrypt$salt$hash` alternative |

## Decisions worth asking about

- **8 pure state machines instead of scattered `useState` flags.** Modal close races, keyboard stepping, and wheel inertia at the top of the archive are deterministic and unit-tested without a browser.
- **Database-backed rate limiting for serverless.** Login attempts go through an atomic PostgreSQL RPC so limits hold across serverless instances, with an in-memory fallback if the DB is unreachable.
- **Real paper and film textures over SVG noise filters.** Pre-baked Texturelabs WebP overlays cut GPU overhead and look closer to real print stock.
- **Permanent catalog numbers (`DK-001+`).** Assigned once from a Postgres sequence so reordering or swapping data sources never changes a Reel's ID.
- **Desktop-only Lenis and reduced-motion parity.** Touch devices use native scrolling; `prefers-reduced-motion` skips Lenis, the intro animation, and the hero video (showing a static poster instead).

## Limitations

- **Mobile compatibility is Work in Progress.** Desktop gets the full experience; mobile currently shows a dedicated WIP screen.
- **Single-curator auth.** `/studio` uses one shared passphrase rather than multi-user accounts.
- **External YouTube playback.** Tickets link out to YouTube in a new tab instead of embedding an iframe player.
- **Local sample notes.** The local fallback dataset in `src/data/videos.ts` still has placeholder Curator's Notes until updated via `/studio`.
