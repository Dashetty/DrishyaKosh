/** Subtle film grain — an animated sheet over the whole projection. The
 *  sheet runs 8% past every edge so the stepped translation never shows a
 *  seam. */
export function Grain() {
  return (
    <div
      aria-hidden
      className="anim-grain pointer-events-none fixed -inset-[8%] z-40 opacity-[0.14] mix-blend-overlay max-md:hidden"
      style={{
        backgroundImage: "url('/textures/film-grain-tile.webp')",
        backgroundSize: '256px 256px',
      }}
    />
  );
}
