"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useReducedMotion } from "@/lib/useReducedMotion";

/**
 * RETIRED (ADR-0017) — kept for history only. The opening card in
 * TitleCard.tsx replaced this Swiss poster, and the `.plate-*` stylesheet was
 * removed with it; re-wiring this file needs those styles restored from git
 * first.
 *
 * Theater — ACT I, the opening title plate (ADR-0015).
 *
 * One pinned, scroll-driven scene built as a Swiss poster: a flat red field,
 * black + white only, a giant cropped white D as the ground, and seven type
 * blocks each sitting on its own diagonal — the year down its 56°, the
 * wordmark along its −15°, the name up its 55°, the alphabet across them,
 * the tagline in the top-left, the numeral specimen top-right, the ampersand
 * bottom-right, the colophon bottom-left.
 *
 * The scroll composes the plate; it never tears it down:
 *   compose (0 → 0.72) — every block travels in along its own axis, starts
 *     over-rotated, and settles into its exact pose. The D and the colophon
 *     are the ground: they are always there, so the hero is never an empty
 *     red field, and the first paint reads as a printed sheet being filled.
 *   hold (0.72 → 1) — the blocks drift a few pixels along their axes at
 *     different rates; the poster keeps breathing without wobbling.
 *   handoff — at the pin's end the poster scrolls away like any other block,
 *     straight onto the Archive's sticky stage. There is no lifted sheet, no
 *     bare ink stage and no ACT II intertitle: that stretch read as a stale
 *     blank section between the plate and the deck.
 *
 * Two layers per block: `.plate-el` owns the anchor + the static pose (CSS,
 * never touched by GSAP), and its inner `[data-plate]` is the only element
 * the scrub transforms. One layer would let a rotation tween overwrite the
 * poster's angles mid-scrub.
 *
 * Scrub 0.55, not the house 1.1: Lenis already owns the scroll lag (lerp
 * 0.09) and a second smoothing pass reads floaty.
 *
 * reduced motion: the finished plate, fully visible, no pin — a still.
 */

type Enter = {
  id: string;
  x: string;
  y: string;
  r: number;
  at: number;
};

/* entrance — each block comes in along its own axis, over-rotated, and
   settles. The offsets are deliberately larger than the travel of the
   drift so the compose reads as arrival, not as a slow reveal. */
const ENTER: Enter[] = [
  { id: "year", x: "12vw", y: "-24vh", r: 26, at: 0 },
  { id: "numerals", x: "24vw", y: "-6vh", r: 18, at: 0.03 },
  { id: "paragraph", x: "-18vw", y: "-12vh", r: -22, at: 0.05 },
  { id: "wordmark", x: "-32vw", y: "6vh", r: -13, at: 0.08 },
  { id: "alphabet", x: "26vw", y: "6vh", r: 16, at: 0.13 },
  { id: "name", x: "24vw", y: "26vh", r: 20, at: 0.17 },
  { id: "amp", x: "18vw", y: "28vh", r: -16, at: 0.21 },
];

/* the hold — a few px along each block's own axis, at different rates */
const DRIFT: Array<{ id: string; x?: string; y?: string; r?: number }> = [
  { id: "year", y: "-1.6vh", r: 0.6 },
  { id: "numerals", y: "-0.7vh" },
  { id: "paragraph", y: "0.9vh" },
  { id: "wordmark", x: "0.8vw", y: "-1.4vh" },
  { id: "alphabet", y: "-1vh" },
  { id: "name", y: "1.4vh", r: -0.4 },
  { id: "amp", y: "-1.2vh" },
  { id: "d", y: "-1.1vh" },
];

const COMPOSE_END = 0.72;
const HOLD_END = 1;
/* The first score's last entrance ended at 0.36. Scale the stagger and the
   tween length together so the compose fills its new span without changing
   the overlap between blocks. */
const ENTER_SCALE = COMPOSE_END / 0.36;

export function Theater() {
  const rootRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const root = rootRef.current;
    if (!root) return;

    const block = (id: string) =>
      root.querySelector<HTMLElement>(`[data-plate="${id}"]`);

    gsap.registerPlugin(ScrollTrigger);

    const scene = gsap.timeline({
      scrollTrigger: {
        trigger: root,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.55,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });

    /* compose — each block arrives along its own axis. The duration is
       short relative to the stagger so the blocks overlap in flight, the
       way a poster is built up in passes rather than one element at a time. */
    for (const e of ENTER) {
      const el = block(e.id);
      if (!el) continue;
      scene.fromTo(
        el,
        { x: e.x, y: e.y, rotation: e.r, autoAlpha: 0 },
        {
          x: 0,
          y: 0,
          rotation: 0,
          autoAlpha: 1,
          duration: 0.15 * ENTER_SCALE,
          ease: "power3.out",
        },
        e.at * ENTER_SCALE
      );
    }

    /* hold — the composition keeps breathing while the pin is still */
    for (const d of DRIFT) {
      const el = block(d.id);
      if (!el) continue;
      scene.to(
        el,
        {
          x: d.x ?? 0,
          y: d.y ?? 0,
          rotation: d.r ?? 0,
          duration: HOLD_END - COMPOSE_END,
          ease: "none",
        },
        COMPOSE_END
      );
    }

    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) ScrollTrigger.refresh();
    });

    return () => {
      alive = false;
      scene.scrollTrigger?.kill();
      scene.kill();
      // strip exactly the inline styles the scrub wrote
      gsap.set(
        [
          ...ENTER.map((e) => block(e.id)),
          ...DRIFT.map((d) => block(d.id)),
        ].filter((el): el is HTMLElement => !!el),
        { clearProps: "all" }
      );
    };
  }, [reduced]);

  /* reduced motion (or the pre-JS paint): the finished plate */
  const staticCard = reduced;
  const hidden = staticCard ? undefined : { opacity: 0 };

  return (
    <section
      ref={rootRef}
      data-hero-scrub=""
      aria-label="DrishyaKosh — the archive's opening title plate"
      className={`relative isolate z-10 bg-landing ${
        staticCard ? "min-h-[100svh]" : "min-h-[200svh]"
      }`}
    >
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <h1 className="sr-only">
          DrishyaKosh — a personal archive of moving pictures, curated by
          Hardeep Dilip Shetty. If it&rsquo;s on here, it&rsquo;s worth the
          watch.
        </h1>

        {/* THE SHEET — the whole poster; it scrolls straight into the Archive */}
        <div aria-hidden className="plate-sheet z-10">
          {/* the ground — the giant white D */}
          <div className="plate-el plate-d">
            <span data-plate="d">D</span>
          </div>

          {/* the year — down its 56° */}
          <div className="plate-el plate-year">
            <span data-plate="year" style={hidden}>
              2026
            </span>
          </div>

          {/* the wordmark — the poster's one black line, crossing the D */}
          <div className="plate-el plate-wordmark">
            <span data-plate="wordmark" style={hidden}>
              DRISHYAKOSH
            </span>
          </div>

          {/* the curator — up its 55°, overlapping the wordmark */}
          <div className="plate-el plate-name">
            <span data-plate="name" style={hidden}>
              HARDEEP DILIP SHETTY
            </span>
          </div>

          {/* the specimen — the poster's signature device */}
          <div className="plate-el plate-alphabet">
            <span data-plate="alphabet" style={hidden}>
              ABCDEFGHIJK
              <br />
              LMNOPQRSTU
              <br />
              VWXYZ
            </span>
          </div>

          {/* the tagline — top-left, black, small */}
          <div className="plate-el plate-paragraph">
            <span data-plate="paragraph" style={hidden}>
              If it&rsquo;s on here, it&rsquo;s worth the watch.
            </span>
          </div>

          {/* the numeral specimen — top-right, black */}
          <div className="plate-el plate-numerals">
            <span data-plate="numerals" style={hidden}>
              {"0123456789 !?&%"}
            </span>
          </div>

          {/* the ampersand — bottom-right, cropped */}
          <div className="plate-el plate-amp">
            <span data-plate="amp" style={hidden}>
              &amp;
            </span>
          </div>

          {/* the colophon — the printed mark, always on the sheet */}
          <div className="plate-el plate-colophon">
            <span className="plate-crest" />
            <span>A personal archive of moving pictures</span>
          </div>
        </div>
      </div>
    </section>
  );
}
