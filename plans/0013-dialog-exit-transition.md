# 0013 — Animate dialog exit for the ticket and watch dialogs

- **Status**: TODO
- **Commit**: bce0642
- **Severity**: MEDIUM
- **Category**: Interruptibility and physicality
- **Estimated scope**: 1 file, about 25 lines in `src/app/globals.css`

## Problem

Both dialogs already fade and lift on open, but close instantly. The open
transition is global, so it applies to the Ticket dialog at
`src/components/ReelIndex.tsx:194` and the Watch lightbox at
`src/components/WatchModal.tsx:57`. The close path snaps because the current
CSS transitions do not include `display` or `overlay` as discrete properties.

Current code, `src/app/globals.css:671`:

```css
/* Watch lightbox backdrop */
dialog::backdrop {
  background: oklch(0.148 0.009 65 / 0.85);
  backdrop-filter: blur(4px);
}

/* Watch lightbox — a soft lift on open (enter only, reduced-motion safe). */
@media (prefers-reduced-motion: no-preference) {
  dialog {
    transition:
      opacity 0.24s cubic-bezier(0.23, 1, 0.32, 1),
      translate 0.24s cubic-bezier(0.23, 1, 0.32, 1),
      scale 0.24s cubic-bezier(0.23, 1, 0.32, 1);
  }
  dialog[open] {
    opacity: 1;
    translate: 0 0;
    scale: 1;
  }
  @starting-style {
    dialog[open] {
      opacity: 0;
      translate: 0 8px;
      scale: 0.985;
    }
  }

  dialog::backdrop {
    transition:
      background-color 0.24s ease,
      backdrop-filter 0.24s ease;
  }
  @starting-style {
    dialog[open]::backdrop {
      background-color: oklch(0.148 0.009 65 / 0);
      backdrop-filter: blur(0);
    }
  }
}
```

Current close logic, `src/components/ReelIndex.tsx:161` and
`src/components/WatchModal.tsx:45`, calls `dlg.close()` directly. That is
correct and must stay.

## Target

Keep the existing 240ms enter. Add a 180ms exit that reverses through the
same curve. Use `display` and `overlay` with `allow-discrete` so the browser
keeps the dialog rendered until the exit finishes.

```css
/* src/app/globals.css, replacing the dialog block shown above */
@media (prefers-reduced-motion: no-preference) {
  dialog {
    transition:
      opacity 0.24s cubic-bezier(0.23, 1, 0.32, 1),
      translate 0.24s cubic-bezier(0.23, 1, 0.32, 1),
      scale 0.24s cubic-bezier(0.23, 1, 0.32, 1),
      display 0.18s allow-discrete,
      overlay 0.18s allow-discrete;
  }
  dialog[open] {
    opacity: 1;
    translate: 0 0;
    scale: 1;
  }
  @starting-style {
    dialog[open] {
      opacity: 0;
      translate: 0 8px;
      scale: 0.985;
    }
  }

  dialog::backdrop {
    transition:
      background-color 0.24s cubic-bezier(0.23, 1, 0.32, 1),
      backdrop-filter 0.24s cubic-bezier(0.23, 1, 0.32, 1),
      display 0.18s allow-discrete,
      overlay 0.18s allow-discrete;
  }
  @starting-style {
    dialog[open]::backdrop {
      background-color: oklch(0.148 0.009 65 / 0);
      backdrop-filter: blur(0);
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  dialog {
    transition:
      opacity 0.12s cubic-bezier(0.23, 1, 0.32, 1),
      display 0.12s allow-discrete,
      overlay 0.12s allow-discrete;
  }
  dialog[open] {
    opacity: 1;
  }
  @starting-style {
    dialog[open] {
      opacity: 0;
    }
  }

  dialog::backdrop {
    transition:
      background-color 0.12s cubic-bezier(0.23, 1, 0.32, 1),
      display 0.12s allow-discrete,
      overlay 0.12s allow-discrete;
  }
}
```

Modals are exempt from trigger-anchored origin rules, so scaling from center
is correct. Do not add a transform-origin override.

## Repo conventions to follow

- Motion CSS lives in `src/app/globals.css`, not in component class lines.
- The house curve is already inline throughout the repo:
  `cubic-bezier(0.23, 1, 0.32, 1)`. Keep that exact value.
- The existing `@starting-style` block at `src/app/globals.css:689` is the
  exemplar for first-frame state. Extend it, do not replace it with JS.
- Reduced motion removes movement and keeps opacity or color feedback.

## Steps

1. In `src/app/globals.css`, replace the `@media (prefers-reduced-motion:
   no-preference)` dialog block with the target block above.
2. Keep `dialog::backdrop` background and blur declarations unchanged.
3. Add the reduced-motion block shown above immediately after the
   no-preference block.
4. Do not edit `src/components/ReelIndex.tsx` or
   `src/components/WatchModal.tsx`. `showModal()` and `close()` already give
   the CSS the display change it needs.
5. Do not change the `backdrop:` Tailwind utilities on either dialog element.

## Boundaries

- Do NOT touch the pinned Archive, blur reveal, filter animation, or row
  hover code.
- Do NOT add JS timelines, GSAP, or new dependencies.
- Do NOT change aria labels, focus return, or scroll lock logic.
- If the dialog CSS at the cited lines has drifted from the excerpt, STOP and
  report instead of improvising.

## Verification

- **Mechanical**: `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm build`, and
  `pnpm exec playwright test` must pass with no new failures.
- **Feel check**: run the dev server at 1440x900.
  - Open a row ticket. It should fade in from `scale(0.985)` and `translateY(8px)` in 240ms.
  - Press Escape. The ticket should fade and settle back through the same curve in about 180ms before disappearing.
  - From that ticket, press WATCH. The nested lightbox should enter without closing the ticket.
  - Close the lightbox, then close the ticket. The ticket must still hold the projector state until its own exit finishes.
  - Repeat rapidly. The dialog must never stay invisible but open.
  - In DevTools Animations, slow playback to 10 percent and confirm `display` stays discrete until the exit ends.
  - Toggle `prefers-reduced-motion: reduce`. Only opacity and backdrop color change, over 120ms. No translate or scale.
- **Done when**: Escape, backdrop click, and nested WATCH all close without a visual snap, and reduced motion has no movement.
