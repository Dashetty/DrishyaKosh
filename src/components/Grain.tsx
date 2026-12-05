const NOISE_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E";

/** Subtle film grain — an animated 9% sheet over the whole projection. The
 *  sheet runs 8% past every edge so the stepped translation never shows a
 *  seam. */
export function Grain() {
  return (
    <div
      aria-hidden
      className="anim-grain pointer-events-none fixed -inset-[8%] z-40 opacity-[0.09] max-md:hidden"
      style={{ backgroundImage: `url("${NOISE_URI}")` }}
    />
  );
}
