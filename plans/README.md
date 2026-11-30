# Animation improvement plans, DrishyaKosh

Active backlog from the motion audit at commit `4740f20`. Completed, superseded
and stale plans are in `archive/`.

## Active

| # | Title | Severity | Status |
|---|-------|----------|--------|
| 0013 | Dialog exit transition for ticket and watch dialogs | MEDIUM | OPEN. The CSS-only close does not visually fade in Chromium; see `NEXT_SESSION.md`. |
| 005 | Footer reveal on scroll | LOW | OPTIONAL. Still applies to the mounted Footer, not implemented. |

0013 supersedes the exit half of the old watch-lightbox plan. Its entrance is
already in `src/app/globals.css`.

## Archived

`archive/` holds plans that are done, superseded by ADR-0016, or written against
components that are no longer mounted. Status lines inside those files describe
their original point in time and are not active backlog.
