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
  dropped in favor of the floating red opening card, which was later replaced by
  the seamless Movie Title Card (ADR-0023).
- **A projector-beam loader** — a beam rises, the wordmark appears, the page
  fades in. Built, then replaced by the frame counter (plan 008), which reports
  real progress instead of miming it.

## Consequences

- A new surface starts from the existing oxblood and Crisp Alabaster tokens
  (ADR-0022). If a proposal needs a new colour, face or texture family, that is
  the trade being reopened, not a detail.
