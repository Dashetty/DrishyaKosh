// Module scope: evaluated once per runtime (server render + client hydration
// both re-evaluate the module fresh, then never again) — so the two agree
// except across an in-flight New Year's minute.
const YEAR = new Date().getFullYear();

/**
 * Footer — minimal colophon closing the archive.
 * FLIP IT OVER and GET THE REEL category links were retired so the ReelIndex
 * header tabs own all filtering and the page closes cleanly.
 */
export function Footer() {
  return (
    <footer className="relative flex flex-col items-center gap-8 px-6 pb-20 pt-24 text-center">
      <p aria-hidden className="block w-24 border-t border-hairline" />
      <p className="font-body text-[0.75rem] text-smoke">
        A personal archive curated by Hardeep Dilip Shetty · {YEAR}
      </p>
    </footer>
  );
}
