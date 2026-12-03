/**
 * Opening-card photo pipeline (one-shot, re-runnable).
 *
 * `public/HeroSection/MAIN IMAGE` is the curator's supplied plate: 1213 × 274,
 * no extension, and already printed in the card's red/black duotone. The card
 * shows it at ~1213 CSS px wide on a 1366 desktop, so it is served at 2× for
 * retina and in both AVIF and WebP:
 *
 *   public/hero/curated-frame@2x.avif   (opaque photographic plane)
 *   public/hero/curated-frame@2x.webp   (fallback)
 *
 * The asset's own 4.427 aspect is what sets the card's height, so the plate is
 * upscaled — never cropped. Idempotent: skips existing outputs.
 */
import sharp from "sharp";
import { mkdirSync, existsSync, statSync } from "node:fs";

const SRC = "public/HeroSection/MAIN IMAGE";
const OUT = "public/hero";
const WIDTH = 2426; // 2× the 1213px plate

mkdirSync(OUT, { recursive: true });

const jobs = [
  ["avif", { quality: 58, effort: 6, chromaSubsampling: "4:2:0" }],
  ["webp", { quality: 82, effort: 6 }],
];

for (const [fmt, opts] of jobs) {
  const out = `${OUT}/curated-frame@2x.${fmt}`;
  if (existsSync(out)) {
    console.log("skip (exists):", out);
    continue;
  }
  const meta = await sharp(SRC).metadata();
  await sharp(SRC, { limitInputPixels: false })
    .resize({ width: Math.min(WIDTH, meta.width * 2), kernel: "lanczos3" })
    .toFormat(fmt, opts)
    .toFile(out);
  console.log(`${out}  ${(statSync(out).size / 1024).toFixed(0)}KB`);
}
console.log("done");
