"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useReducedMotion } from "@/lib/useReducedMotion";

/**
 * Hero — rebuilt from vigilante.group's "LAWLESS CREATIVITY" block.
 *
 * Mechanics cloned 1:1 against the live site (MCP inspection, 1000×700):
 *  - full-bleed signal-red statement, min-height 200svh, overflow clipped
 *  - a sticky 100svh viewport inside holds two massive SVG word-lines
 *    (their svg is byte-identical: viewBox "0 30 1000 140",
 *    textLength 1000, lengthAdjust spacingAndGlyphs, fontSize 180px)
 *  - load: line one is stretched to the full track — measured in the wild
 *    as height:100vh inline (a viewport-tall taffy word) — with a subtle
 *    idle pulse until the first scroll hands over
 *  - the threshold pull (ADR-0012): the scrub starts one viewport early —
 *    `top bottom` — so while the red wall rises on natural scroll the
 *    DRISHYA taffy is pulled from a flat ribbon on the red floor up to the
 *    full poster height, landing exactly as the section's top reaches the
 *    viewport top. No pin is added: the entry spends the section's own
 *    entry travel, the scrollbar is never hijacked, and the sticky
 *    composition below takes over from the poster state
 *  - scroll drives the composition: line one parks at 40.5% of track
 *    (+ top gutter), line two at 44.3% — the balanced two-line wall their
 *    scrub rests on at the user's reference frame; the leftover spread is
 *    the justify-between gap
 *  - the Litterbox tagline fades over the final state, scribble draws itself
 *  - an angled red wedge hands the section off to the ink archive below
 *  - reduced motion: static accounting — both lines parked at the balanced
 *    proportions, tagline, no pin
 */
export function Hero() {
  const rootRef = useRef<HTMLElement>(null);
  const firstLineRef = useRef<HTMLDivElement>(null);
  const secondLineRef = useRef<HTMLDivElement>(null);
  const taglineRef = useRef<HTMLDivElement>(null);
  const scribbleRef = useRef<SVGPathElement>(null);
  const wedgeRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const root = rootRef.current;
    const first = firstLineRef.current;
    const second = secondLineRef.current;
    const tagline = taglineRef.current;
    const scribble = scribbleRef.current;
    const wedge = wedgeRef.current;
    if (!root || !first || !second || !tagline || !scribble || !wedge) return;

    gsap.registerPlugin(ScrollTrigger);

    // height system: both word-lines are driven off the sticky track (the
    // lines column === the 100svh viewport). Like vigilante, each line's svg
    // carries a top gutter (padding-top: 1.8rem / md:5.6rem — their 6.2vw
    // --gutter), so line heights are GLYPH fractions expressed as
    // fraction-of-track + gutter in px:
    //  - load: line one fills the track (their measured load state is an
    //    inline height:100vh — a viewport-tall taffy word)
    //  - rest: line one parks at 40.5% of track + gutter, line two at 44.3%
    //    — measured off vigilante's balanced wall (420px LAWLESS above its
    //    110px gutter, 460px CREATIVITY at a 1038px viewport); the leftover
    //    spread is the justify-between gap. No "fill the remainder" math —
    //    the gap survives, exactly as on the live site.
    const LINE1_GLYPH = 0.405;
    // KOSH's share — tightened toward DRISHYA per ADR-0013. Responsive:
    // the desktop gutter (5.6rem inside line one's height) already leaves
    // only ~20px of track slack, so the desktop nudge is small (0.443 →
    // 0.452, gap ~14px) while mobile's structural gap (~80px) closes to
    // ~35px at 0.50.
    const line2Glyph = () =>
      window.matchMedia("(min-width: 48rem)").matches ? 0.452 : 0.5;
    // the threshold pull: at entry the word lies flat on the red floor — a
    // squashed ribbon whose glyphs are 12% of the track (gutter above it) —
    // and is stretched to the full poster height across the section's own
    // entry travel (top bottom → top top, ~100svh of natural scroll)
    const ENTRY_GLYPH = 0.12;
    const track = second.parentElement;
    const trackHeight = () => track?.offsetHeight ?? first.offsetHeight;
    const gutter = () => parseFloat(getComputedStyle(first).paddingTop) || 0;
    const line1End = () => trackHeight() * LINE1_GLYPH + gutter();
    const line2End = () => trackHeight() * line2Glyph();
    const scribbleLength = scribble.getTotalLength();

    // timeline span = the section's height (from `top bottom` to
    // `bottom bottom`); the entry phase takes the viewport's share of that
    // span (one viewport of natural travel), so the poster state lands
    // exactly at `top top`. Computed once — a resize drifts the split by a
    // couple percent of scroll, well inside the scrub lag.
    const entrySpan = Math.min(
      0.5,
      window.innerHeight / root.offsetHeight,
    );
    const rest = 1 - entrySpan;

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: root,
        start: "top bottom", // the pull begins as the red wall peeks over the fold
        end: "bottom bottom", // the 200svh block buys ~100svh of pinned scroll
        scrub: 0.6,
        invalidateOnRefresh: true,
      },
    });

    tl.fromTo(
      first,
      // flat ribbon: gutter + a 12% glyph — the word lying on the floor.
      // ONE keyframed tween owns line-one's height for the whole journey
      // (the pull, then the squeeze): a single writer, so an
      // invalidateOnRefresh re-init can't let a later tween's from state
      // stomp the ribbon at progress 0
      { height: () => gutter() + trackHeight() * ENTRY_GLYPH },
      {
        keyframes: [
          // the threshold pull: ribbon → full poster height across the
          // section's own entry travel
          { height: () => trackHeight(), duration: entrySpan, ease: "none" },
          // the pinned squeeze: poster → the balanced wall fraction
          { height: line1End, duration: 0.4 * rest, ease: "none" },
        ],
        ease: "none",
      },
      0
    )
      .fromTo(
        second,
        { height: "0svh" },
        { height: line2End, duration: 0.55 * rest, ease: "none" },
        entrySpan + 0.15 * rest
      )
      .fromTo(
        tagline,
        { opacity: 0 },
        { opacity: 1, duration: 0.16 * rest, ease: "power1.out" },
        entrySpan + 0.72 * rest
      )
      .fromTo(
        scribble,
        { strokeDashoffset: scribbleLength },
        { strokeDashoffset: 0, duration: 0.15 * rest, ease: "power1.out" },
        entrySpan + 0.78 * rest
      )
      .fromTo(
        wedge,
        { clipPath: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)" },
        {
          clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 35%)",
          duration: 0.15 * rest,
          ease: "none",
        },
        entrySpan + 0.82 * rest
      );

    // idle breathe — subtle top-anchored pulse on the word itself, alive
    // until the first scroll hands control to the scrubbed composition
    const firstSvg = first.querySelector("svg");
    let breathe: gsap.core.Tween | null = null;
    if (firstSvg) {
      breathe = gsap.fromTo(
        firstSvg,
        { scaleY: 1 },
        {
          scaleY: 1.03,
          duration: 2.6,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
          transformOrigin: "50% 0%",
        }
      );
    }
    const stopBreathe = () => breathe?.kill();
    window.addEventListener("scroll", stopBreathe, {
      once: true,
      passive: true,
    });

    // word-line heights are svh/px-sensitive: refresh once real fonts land.
    // Guarded so a fonts promise that resolves after unmount can't refresh
    // the triggers of a torn-down hero.
    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) ScrollTrigger.refresh();
    });

    return () => {
      alive = false;
      window.removeEventListener("scroll", stopBreathe);
      breathe?.kill();
      tl.scrollTrigger?.kill();
      tl.kill();
      // targeted teardown: strip exactly the inline styles GSAP wrote. The
      // reduced-motion value can flip right after hydration
      // (useSyncExternalStore resolves its client snapshot post-hydration),
      // and without this the stale inline heights from the pre-flip pass
      // would override the JSX-authored reduced state.
      gsap.set([first, second], { clearProps: "height" });
      gsap.set(tagline, { clearProps: "opacity" });
      gsap.set(wedge, { clearProps: "clipPath" });
      gsap.set(scribble, { clearProps: "strokeDashoffset" });
      const firstSvg = first.querySelector("svg");
      if (firstSvg) gsap.set(firstSvg, { clearProps: "transform" });
    };
  }, [reduced]);

  return (
    <section
      ref={rootRef}
      data-hero-scrub=""
      className={`relative isolate z-10 bg-signal ${
        reduced ? "min-h-[100svh]" : "min-h-[200svh]"
      }`}
    >
      {/* screen-printed halftone tooth on the wall (ADR-0013) */}
      <div aria-hidden className="hero-halftone" />
      {/* angled wedge hand-off into the ink archive below */}
      {!reduced && (
        <div
          ref={wedgeRef}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-full z-0 h-[10vh] bg-signal md:block"
          style={{ clipPath: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)" }}
        />
      )}

      <div
        className={
          reduced
            ? "min-h-[100svh] px-[1.8rem] md:px-[5.6rem]"
            : "min-h-[calc(200svh+3.6rem)] px-[1.8rem] md:min-h-[calc(200svh+11.2rem)] md:px-[5.6rem]"
        }
      >
        <div className="sticky top-0 h-[100svh] w-full">
          <h1 className="sr-only">
            DrishyaKosh — Curated YouTube Video collection by Hardeep Dilip
            Shetty
          </h1>

          {/* the two word-lines */}
          <div
            aria-hidden
            className="flex h-full w-full flex-col justify-between overflow-hidden"
          >
            <div
              ref={firstLineRef}
              className={`w-full shrink-0 overflow-hidden pt-[1.8rem] md:pt-[5.6rem] ${
                // pre-JS paint shows the poster (the taffy at full track
                // height, gutter inside); the entry tween immediately re-arms
                // it to the flat ribbon and pulls it up. Reduced parks at the
                // same glyph fraction the scrub lands on
                reduced
                  ? "h-[calc(40.5svh+1.8rem)] md:h-[calc(40.5svh+5.6rem)]"
                  : "h-[100svh]"
              }`}
            >
              <svg
                className="block h-full w-full select-none"
                viewBox="0 30 1000 140"
                preserveAspectRatio="none"
              >
                {/* baseline y=168: Unbounded's measured ink ascent at 180px
                    is 138 → cap-top flush with viewBox top 30; descent is
                    3 units, sub-pixel at any stretch */}
                <text
                  x="0"
                  y="168"
                  textLength="1000"
                  lengthAdjust="spacingAndGlyphs"
                  style={{
                    fill: "var(--color-ink)",
                    fontFamily: "var(--font-display)",
                    fontWeight: 400,
                    fontSize: "180px",
                  }}
                >
                  DRISHYA
                </text>
              </svg>
            </div>
            <div
              ref={secondLineRef}
              className={`w-full shrink-0 overflow-hidden ${
                reduced ? "h-[50svh] md:h-[45.2svh]" : ""
              }`}
              style={reduced ? undefined : { height: "0svh" }}
            >
              <svg
                className="block h-full w-full select-none"
                viewBox="0 30 1000 140"
                preserveAspectRatio="none"
              >
                <text
                  x="0"
                  y="168"
                  textLength="1000"
                  lengthAdjust="spacingAndGlyphs"
                  style={{
                    fill: "var(--color-ink)",
                    fontFamily: "var(--font-display)",
                    fontWeight: 400,
                    fontSize: "180px",
                  }}
                >
                  KOSH
                </text>
              </svg>
            </div>
          </div>

          {/* Litterbox tagline over the final state */}
          <div
            ref={taglineRef}
            className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
            style={{ opacity: reduced ? 1 : 0 }}
          >
            <div className="max-w-[60vw] text-center md:max-w-[33vw]">
              <p className="font-hand text-[clamp(2rem,4.5vw,5rem)] leading-[0.9] text-bone">
                Curated
                <br />
                YouTube
                <br />
                Video collection
                <br />
                By Hardeep
                <br />
                Dilip Shetty
              </p>

              <svg
                className="mx-auto mt-[0.6em] block h-auto w-full"
                width="512"
                height="114"
                viewBox="0 0 512 114"
                fill="none"
                aria-hidden
              >
                <path
                  ref={scribbleRef}
                  d="M61.0584 60.1151C79.5835 61.3332 98.1086 62.5514 160.421 63.6881C222.733 64.8248 328.271 65.8432 381.882 66.8989C435.493 67.9546 433.978 69.0168 359.218 77.0463C284.458 85.0759 136.498 100.041 59.7168 107.75C-17.0644 115.459 -18.1833 115.459 50.5699 98.6159C119.323 81.773 257.982 48.0873 346.934 28.56C435.885 9.03269 470.927 4.68468 489.517 2.49121C508.106 0.297731 509.181 0.390544 510.902 0.603356"
                  stroke="var(--color-bone)"
                  strokeLinecap="round"
                  style={{
                    strokeDasharray: 1302.7,
                    strokeDashoffset: reduced ? 0 : 1302.7,
                  }}
                />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
