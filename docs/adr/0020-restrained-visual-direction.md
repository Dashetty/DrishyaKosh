# The visual direction is restrained, on one film stock

The Archive aims at a professional film archive, not a motion demo: a warm
charcoal and paper palette, one duotone treatment across every photograph,
texture that sits under the content instead of competing with it, and
transitions you feel rather than watch. The reference the Curator set was
siena.film. This is why later screens kept losing moving parts instead of
gaining them, and why a new effect has to earn its place before it ships.
The palette, the type stack and the texture rules themselves live in
`globals.css` and in the Style Guide in `CONTEXT.md`; this record is only the
reason they are shaped that way.

## Considered Options

The opening screens and the loader below were each built and each dropped.
Their ADRs are deleted; this is the only record of them now.

- **More animation** — the first build's direction: parallax, velocity blur,
  physics and chrome on every surface. Dropped on review: the page read as a
  tech demo and the loader as a placeholder.
- **A taffy hero with a halftone wall** — the wordmark drawn up through a seam,
  over a screen-printed ink dot matrix. Built, then replaced by the theater
  card in the next redesign.
- **A golden-age theater card** — closed velvet curtains inside a gold
  proscenium, a Broadway marquee and a Caslon Antique playbill. Built, then
  replaced by the Swiss poster; the display faces retired with it.
- **A Swiss poster** — a flat red field, one giant cropped letterform and type
  blocks on their own diagonals, taken from a Miedinger reference. Built, then
  dropped: the Curator chose the floating red plate as the intended opening
  screen (ADR-0017), which keeps the restraint and drops the derivation.
- **A projector-beam loader** — a beam rises, the wordmark appears, the page
  fades in. Built, then replaced by the frame counter (plan 008), which reports
  real progress instead of miming it.

## Consequences

- The one-fiction exception is deliberate and narrow: the Opening Card owns
  its own deep red (`#AB0000`) rather than the shared signal red, because
  Chromium clips the shared token (ADR-0017). It is not a licence to add local
  colours.
- A new surface starts from the existing tokens and one existing treatment. If
  a proposal needs a new colour, face or texture family, that is the trade
  being reopened, not a detail.
