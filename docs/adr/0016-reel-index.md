# The ReelIndex — an uncut ticket sheet replaces the carousel

The Archive is now a vertical index instead of a scroll-driven curved deck.
`ReelIndex.tsx` renders every Reel as a tall perforated stub (92–104px on
desktop) with a dashed rule: `DK-###` catalog number in a fixed column, a
large uppercase title + creator, the Curator's Note in one aligned serif
column, and the Category tag with a `↗` affordance. Year and runtime stay on
the Ticket, not in the list. A closing `Scroll for more (N reels)` line prints
the sheet's last edge. `ReelCarousel.tsx` and its stylesheet remain in the
tree, like the other retired components. (That file and the other unreachable
components were deleted in `347677d`; this record is history.)

## Header

One `1fr auto 1fr` grid keeps the **Reel Mark** on the true centre line while
`THE ARCHIVE` sits left and the filter tabs sit right. The header has a solid
ink fill, extra top padding and `line-height: 1.1`; all three items share one
centre line. It keeps its natural height in a flex column, and the measured
height is published as `--header-h` for diagnostics only. Through tablet
widths the tabs take a scrollable second row. The mark moved out of
`SiteNav`: there is exactly one instance, in flow here, bone over ink.

The `ALL CATEGORIES · 12 REELS` header subtext is gone. The count, when shown
at all, lives in the closing hint line. Active tab indicators use
`--color-bone` for `ALL` and the existing `CATEGORY_SPINE` accent for the four
Categories; no new colours or fonts were introduced.

## Interaction

Fine pointers get a quiet hover: row surface tint, a 5px → 7px full-height
category spine flush with the sheet edge, a 3px title nudge, and a graded
16:9 thumbnail (`clamp(6rem, 8vw, 9rem)` wide) holding the existing duotone
filter with a pure-white inset outline. All chrome transitions are 240ms.
The preview box is always in the grid, so nothing reflows. Touch devices and
reduced motion do not render it. On small screens the row stacks lead, note
and tag on three lines; the note lines up under the title past the catalog
column.

## Scroll behaviour

The section is `100dvh` and pinned by one ScrollTrigger with id
`archive-pin`. The header holds while `.ri-viewport` shows a clipped,
flex-sized window and only `.ri-list` translates. `distance()` is
`list.offsetHeight - viewport.clientHeight`, read through function values and
`invalidateOnRefresh`. No inner scroll container exists, so Lenis keeps
ownership of the page.

The bottom 28 percent of the viewport is the fade zone. In the pin's single
`onUpdate`, cached row tops plus the list's current y give each row's
position. `FADE_ZONE`, `MAX_BLUR`, `MIN_OPACITY` and `MAX_OFFSET_Y` are the
tuning constants. `gsap.quickSetter` writes `--ri-blur`, `--ri-opacity` and
`--ri-y` to `.ri-content` only, with `will-change` added just for rows in the
zone. The coloured `.ri-bar` sits outside `.ri-content`, so it never blurs.

Filter changes fade outgoing rows, refresh the trigger and scroll to
`trigger.start`, using Lenis when present and native scroll otherwise.
Keyboard focus on an offscreen row scrolls the page smoothly. Reduced motion
keeps the pin and list movement but leaves every row sharp. The same global
Lenis sync from `SmoothScroll` is reused.

Clicking a row opens the existing `TicketFrame` (`variant="modal"`) in a
centered `<dialog>` over the WatchModal backdrop treatment. The dialog owns
the projector hold and Lenis scroll lock for its lifetime; arrows below the
ticket wrap through the filtered list, `Esc` and backdrop clicks close, and
the Ticket's picture and WATCH stub link out to the Reel on YouTube in a new
tab (ADR-0019), so there is no nested lightbox to inherit the hold.

## Considered Options

Recorded here because the ADRs that described them are deleted; this is the
only place the dropped approaches are written down now.

- **Keep the Drum and the Rail.** A pinned, infinitely looping carousel with
  per-frame lerp, idle snap, physics culling beyond ±1.7 and velocity blur on
  the frame layer, plus a fixed HUD and vertical Rail tabs to change Category.
  Dropped: the loop showed a handful of Frames and hid the rest behind
  virtualisation. Twelve handpicked Reels print on one sheet, and the sheet is
  the archive's argument — you can see how little is here. The Rail went with
  it: with every Category's rows on screen at once there is nothing to switch
  between, so the header tabs do that job in one line.
- **Keep the film-roll settle-snap.** Debounced settle to the nearest Frame
  centre on fine pointers, native CSS `scroll-snap` on touch. Dropped: the
  sheet is one continuous scrub, not discrete Frames. There is no per-Frame
  gate to settle into, and a snap would fight the pin. The residual touch
  `scroll-snap` CSS is inert — nothing in the tree carries `[data-snap-point]`.
- **Keep the Intertitle cards.** "REEL 01 — DESIGN" cards between groups.
  Dropped: the Category tag column does that work in one line per row.
- **Keep the HUD catalogue readout.** A fixed top-centre `DK-nnn` readout while
  pinned. Dropped: the catalog number is a fixed column in the sheet, so the
  readout repeated what was already on screen.
- **Keep the inner scroll container.** A scrolled list inside the pinned
  section. Dropped: Lenis keeps ownership of the page, so there is one scroll
  owner and no nested scroll context to trap the wheel.

## Consequences

- `page.tsx` filters on tab / footer picks without scroll gliding; `?category=`
  deep links still work.
- `tests/depth-of-field.spec.ts` was replaced with `tests/reel-index.spec.ts`;
  `tests/watch-modal-lock.spec.ts` was rewritten for the nested dialogs. The
  index spec asserts the centred mark, fixed grid, pin and handoff, filter
  reset, blur reversal, focus scrolling, reduced motion and a 30 row list.
- Reduced motion keeps the pinned list movement, drops the blur and uses
  native scroll. The ticket dialog still locks the document natively.
