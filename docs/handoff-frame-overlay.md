# Handoff: place the viewfinder frame on the landing portrait

For an agent that can view images. You have eyes. The previous agent does not,
so it stopped here instead of guessing.

Owner: Hardeep. Repo: `/home/hardeepshetty/CurrTest/DrishyaKosh`. Branch `main`,
last commit `8e367af`. Dev server on port 3000; only one can run at a time.

## Done (2026-12-05)

Route 1 shipped, with the exposure scale from the scan kept on the mat's right
rim. The tape strips are removed for now, and a different tape comes later.
`.portrait-grade::after` was deleted because it never painted. The four-route
comparison page and its assets are gone. The measurements and the asset geometry
live in `NEXT_SESSION.md`, section "Portrait frame (signed off)".

## Read first

- `AGENTS.md`, including the `simple-english` rule. Every chat reply and every
  document uses plain English. No em dashes in new copy or comments.
- `NEXT_SESSION.md` for the open threads. Do not touch the colour work; it waits
  for Experiment 5 in `docs/color-experiment.md`.
- `src/components/Prelude.tsx` lines 335 to 400. This is the portrait.
- `src/app/globals.css`, the `.portrait-grade` block near line 280.

## The job

The owner supplied a frame texture and wants it to sit on the landing portrait,
so the portrait reads as a photo inside a viewfinder or photo frame. The frame
is at `public/Retro Analog Viewfinder Overlay.png`.

The texture has no transparent window, so it cannot simply sit on top of the
photo. Choose a route, show the owner a live comparison, and build the winner.

## What the page looks like today

The portrait is a rounded card, 4:5, with a small border and a shadow.

- Wrapper: `w-[min(19rem,66vw)] overflow-hidden rounded-[1.9rem] border border-bone/25 shadow-paper md:w-[21rem]`.
- Image: `/curator-portrait@2x.avif` and `.webp`, 1400 by 1750, class
  `portrait-grade block aspect-4/5 w-full object-cover`.
- Two tape strips are already there: `bg-bone/30` and `bg-bone/25` rotated spans,
  placed at `-top-3 left-8` and `-right-6 -bottom-4`.
- The two goldie hand marks `Hello` and `there` sit above the card.

Measured on the live page, the card renders:

| Viewport | Card size |
| --- | --- |
| 390 wide | 255 by 319 |
| 768 and up | 336 by 420 |

It stops growing after `21rem`, so no screen needs more than 1008 by 1260
pixels at 3x density.

## What the texture actually is

Measured with `sharp`, not by eye. Look at it yourself before deciding.

- 1122 by 1402, PNG, three channels, no alpha, 1.6 MB.
- Black margin all round: about 70 px left and right, about 190 px top and bottom.
- The artwork inside those margins is about 990 by 970, near square.
- The inside is painted paper, cream, brightest at the centre. It is not a window.
- A soft border ring about 130 px wide runs round the inside edge.
- There is a small mark in the middle of the card.
- A dark band sits at the bottom right, outside the main card.

So the file has two problems, not one: no transparency, and a near square shape
against a 4:5 slot.

## Routes

Show the owner all four as live previews at real size, then build the pick.

1. Matte the centre to alpha. Keep the ring, set the painted middle
   transparent, fade the inner edge, stretch to 4:5. The ring's corners stretch
   about 25 percent taller than drawn.
2. Border image. `border-image` with `slice` and `border-image-width` draws only
   the ring and never paints the middle, so no alpha is needed. Note that
   `border-image` ignores `border-radius`, so the card radius must go or the
   frame must carry its own corner shape.
3. Re-export. Ask the owner for a 4:5 portrait with a real transparent window.
   This is the cleanest result and costs him one export. He delivers to spec.
4. Photo inside the frame. Keep the artwork as the card and inset the portrait
   into the card's inner area. No alpha, no distortion. The portrait becomes
   near square and loses top and bottom, which may suit a photo print.

Recommend to the owner, but let him choose. He judges with his eyes.

## Known bug to fix or raise

`.portrait-grade::after` draws the vignette, but `.portrait-grade` is on the
`img`. Pseudo-elements do not render on a replaced element, so that vignette
never appears. If the frame arrives, decide where the vignette belongs and move
it to a wrapper, or delete the rule. Say which you did.

## Rules that must hold

- Keep `font-display`, `font-hand`, `font-meta` and the named labels. Do not
  remove branded type or design elements without asking.
- Keep the aperture cursor, the pin, the blur, the hover states and the modal.
- Do not change content strings.
- Temporary comparison panels are allowed. Mark each one `TEMPORARY` in a
  comment, mount it in a clearly marked block, and delete it with its block once
  the owner signs off.
- Measure contrast on rendered pixels only. Never report a number you did not
  measure.
- Ask the owner for an asset with the exact size, aspect and format up front.
  Do not accept a file that does not fit the slot.

## Checks before you call it done

```
npx tsc --noEmit
npx oxlint src
npx prettier --check src
npx next build
```

Then load the page in Playwright at 1440 and 390 wide, and confirm: no console
errors, no horizontal overflow, the portrait still readable behind the frame,
and the frame crisp at 2x density. Take a screenshot of each viewport and keep
them for the owner.

## Open question for the owner

Do the two tape strips stay, or does the frame replace them? Do not delete them
on your own.

## Commit style

Small commits, plain English subject, no em dashes. Say what changed and what
you measured. Push to `origin/main` only when the owner is happy with the look.
