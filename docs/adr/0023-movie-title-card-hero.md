# Full-bleed movie title card hero with frozen still-cut montage

Date: 2026-12-12

The second screen is now a full-viewport (`100svh`) movie title card that blends seamlessly out of the `#3b0f16` maroon Prelude and into the `#180507` deep oxblood Archive. Behind a locked Minimal Lockup in Crisp Alabaster Unbounded, an overlapping gold Devanagari stamp (`दृश्यकोश / ARCHIVE · MMXXVI`), and a symmetric `20 [Reel Mark] 26` seal, a muted 24-frame darkroom crimson-black montage (`public/hero/title-reel.mp4`) snap-cuts across frozen still frames at 4.5 frames per second. Each frame holds completely motionless before cutting to the next shot so the background delivers kinetic cinema punch without smooth AI video drift.

## Considered Options

- Keep the floating `#AB0000` red Opening Card on pure `#000` black with sticky intro cover (`ADR-0017`, `ADR-0018`, now deleted). Rejected because the flat black stage and bright crimson red broke visual flow between the maroon Prelude and the oxblood Archive.
- Archival Admission Pass or 35mm contact strip hero. Rejected because static cards lacked the visceral movie title-card impact the Curator wanted between `WELCOME TO` and `THE ARCHIVE`.
- Smooth continuous AI video behind the lockup. Rejected because objects drifting inside each shot felt slow and distracting compared to sharp, frozen still-frame snap-cuts.
- Brutalist heavy square box framing. Rejected on visual review in favor of the cleaner Minimal Lockup with Unbounded and gold accents.

## Consequences

- `TitleCard.tsx` renders the seamless darkroom movie title card, reads live `reelCount` and `categoryCount` from `page.tsx`, pauses background video decode via `IntersectionObserver` when scrolled offscreen, and renders a static poster (`public/hero/title-reel-poster.webp`) under `prefers-reduced-motion: reduce`.
- `Prelude.tsx` drops the `data-intro-cover` sticky overlap so `#3b0f16` Prelude melts directly into the top dissolve of `.cinema-hero`.
- `public/hero/curated-frame@2x.avif`, `public/hero/curated-frame@2x.webp`, `docs/adr/0017-opening-card.md`, and `docs/adr/0018-intro-cover.md` are deleted.
- `tests/flash-detection.spec.ts` verifies the server-hidden pre-scroll lockup, scrubbed arrival, seamless Prelude handoff, reduced-motion static poster, and session reload behavior.
