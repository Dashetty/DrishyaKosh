# Animation improvement plans, DrishyaKosh

Active backlog from the motion audit at commit `4740f20`. Completed, superseded
and stale plans are in `archive/`.

## Active

| # | Title | Severity | Status |
|---|-------|----------|--------|
| 0013 | Animate the Ticket dialog's exit | MEDIUM | OPEN. The CSS-only close does not visually fade in Chromium; see `0013-dialog-exit-transition.md`. |
| 005 | Footer reveal on scroll | LOW | OPTIONAL. Still applies to the mounted Footer, not implemented. |

0013 was written for the ticket and the watch lightbox. The lightbox is gone
(ADR-0019); the ticket's entrance is in `src/app/globals.css` and its exit is
still the open half.

## Archived

`archive/` holds plans that are done, superseded by ADR-0016, or written against
components that are no longer mounted. Status lines inside those files describe
their original point in time and are not active backlog.
