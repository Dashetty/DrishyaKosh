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
| Initial asset transfer reduction | **~60% smaller** |
| Automated unit tests | **41** passing |
| Playwright end-to-end tests | **56** tests across 7 specs |
| Lint & motion-hygiene warnings | **0** |
