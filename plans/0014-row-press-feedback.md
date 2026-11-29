# 0014 — Add press feedback to Archive rows

- **Status**: TODO
- **Commit**: bce0642
- **Severity**: LOW
- **Category**: Feedback and physicality
- **Estimated scope**: 2 files, about 6 lines

## Problem

Archive rows are buttons, but they only respond on hover and focus. A click
has no acknowledgement between pointer down and the ticket dialog opening.
That gap is small, but the row is a frequent target while scanning the index,
so a short press tint is worth adding.

Current code, `src/components/ReelIndex.tsx:72`:

```tsx
<button
  type="button"
  data-ri-row=""
  onClick={() => onOpen(index)}
  onFocus={(e) => {
    if (e.currentTarget.matches(":focus-visible")) onFocus(index);
  }}
  aria-label={`Open ticket for ${video.title}, ${video.creator}`}
  className="ri-row group hover:bg-bone/[0.045] focus-visible:bg-bone/[0.045]"
>
```

Current CSS, `src/components/reelIndex.css:178`:

```css
.ri-row {
  position: relative;
  display: block;
  width: 100%;
  min-height: clamp(5.75rem, 6.2vw, 6.5rem);
  padding: 0.5rem clamp(0.5rem, 1vw, 0.9rem) 0.5rem
    calc(clamp(0.5rem, 1vw, 0.9rem) + 0.55rem);
  border: 0;
  border-bottom: 1px dashed var(--color-hairline);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color 240ms cubic-bezier(0.23, 1, 0.32, 1);
}

.ri-row:focus-visible {
  outline: 1px solid var(--color-bone);
  outline-offset: -2px;
}
```

## Target

A 120ms press tint on bone at 8 percent alpha. No transform on the row: it is
a full-width list target, and a scale press would fight the fixed grid and
the blur reveal. Keep the existing hover and focus states.

```tsx
<button
  className="ri-row group hover:bg-bone/[0.045] focus-visible:bg-bone/[0.045] active:bg-bone/[0.08]"
>
```

```css
.ri-row:active {
  transition-duration: 120ms;
}

@media (prefers-reduced-motion: reduce) {
  .ri-row:active {
    transition-duration: 0ms;
  }
}
```

The curve stays the house curve already declared on `.ri-row`:
`cubic-bezier(0.23, 1, 0.32, 1)`.

## Repo conventions to follow

- Existing press feedback uses `active:scale-[0.97]` with a 180ms house-ease
  transition in `src/components/Footer.tsx:66` and
  `src/components/TicketFrame.tsx:112`. This row uses background only because
  it is a wide text row, not a button chip.
- Tailwind state utilities carry surface state in this codebase:
  `hover:bg-bone/[0.045]` on the same `src/components/ReelIndex.tsx:80`.
- Reduced-motion overrides live in `src/components/reelIndex.css:379`. Add
  the row press override into that existing block.

## Steps

1. In `src/components/ReelIndex.tsx:80`, change the row class from:

   `ri-row group hover:bg-bone/[0.045] focus-visible:bg-bone/[0.045]`

   to:

   `ri-row group hover:bg-bone/[0.045] focus-visible:bg-bone/[0.045] active:bg-bone/[0.08]`

2. In `src/components/reelIndex.css`, add immediately after
   `.ri-row:focus-visible`:

   ```css
   .ri-row:active {
     transition-duration: 120ms;
   }
   ```

3. In the existing `@media (prefers-reduced-motion: reduce)` block at
   `src/components/reelIndex.css:379`, add:

   ```css
   .ri-row:active {
     transition-duration: 0ms;
   }
   ```

4. Do not add `transform`, `scale`, or a new transition property.

## Boundaries

- Do NOT touch the row grid, titles, creator labels, tagline, hover preview,
  spine width, focus outline, pin, blur reveal, or filter animation.
- Do NOT add new dependencies or CSS tokens.
- Do NOT animate `width`, `height`, `top`, or `left`.
- If the cited lines have drifted from the excerpts, STOP and report.

## Verification

- **Mechanical**: `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm build`, and
  `pnpm exec playwright test` must pass with no new failures.
- **Feel check**: run the dev server at 1440x900.
  - Press and hold a row. The surface should tint to bone at 8 percent within about 120ms.
  - Release. The tint should return to the hover state using the existing 240ms curve, not snap.
  - Tab to a row and press Space. Focus feedback stays visible and the dialog still opens.
  - In DevTools Animations, slow playback to 10 percent and confirm only `background-color` changes.
  - Toggle `prefers-reduced-motion: reduce`. The press tint should be immediate, with no transition.
- **Done when**: click, keyboard activation, and rapid repeated presses give clear feedback without layout movement.
