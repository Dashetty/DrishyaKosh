/**
 * Ticket paper texture (one-shot, re-runnable).
 *
 * The designed paper plate (`local-assets/card/better-card.webp`, 3182 × 1113) bakes
 * its own die-cut silhouette: punched holes and a fold at the far left, a
 * perforation with V notches at 66–69% of the width. The ticket now cuts its
 * shape in CSS instead (round corner bites, ADR-0019), so it only needs the
 * paper *texture*. This takes a clean interior slice — clear of the fold and
 * the notch — and saves it as the paper half's background:
 *
 *   public/card/ticket-paper@2x.webp
 *
 * Re-runnable: overwrites the output deterministically.
 */
import sharp from "sharp";
import { statSync } from "node:fs";

const SRC = "local-assets/card/better-card.webp";
const OUT = "public/card/ticket-paper@2x.webp";

// clear of the fold (8.2%) and the perforation notch (65.9–68.6%). The top
// and bottom 12px are trimmed because the plate feathers off to transparent
// there; the ticket cuts its own edge in CSS, so a baked dark rim would read
// as a dirty line along the mask's top and bottom.
const CROP = { left: 500, top: 12, width: 1400, height: 1089 };

const out = await sharp(SRC)
  .extract(CROP)
  .webp({ quality: 88, effort: 6 })
  .toFile(OUT);

console.log(`${OUT}  ${(statSync(OUT).size / 1024).toFixed(0)}KB  ${out.width}×${out.height}`);
