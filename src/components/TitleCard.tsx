"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useReducedMotion } from "@/lib/useReducedMotion";

/**
 * TitleCard — the archive's opening card (ADR-0017).
 *
 * A floating card on a black stage, not a full-bleed poster: a deep red type
 * field over the curated shoreline plate, rounded on all four corners with
 * the stage visible around it. The wordmark is one line of high-contrast
 * serif (P22 Parrish, already the archive's quote face), the tagline sits
 * under it, and two tone-on-tone labels hold the top corners.
 *
 * The section is pulled one viewport up (`-mt-[100svh]`) and painted above
 * the intro, so its black stage *rides over* the pinned intro panel instead
 * of scrolling away beneath it. The intro holds still for exactly that one
 * viewport of travel; then the stage pins.
 *
 *   cover — the black stage climbs the screen. The card is already solid
 *     (it is the panel doing the covering, so it never fades), and its own
 *     print is laid down as it arrives: the corner labels and the wordmark
 *     and the tagline fade in, while the photograph develops downward from
 *     the seam under a black wash. The compose spends exactly the cover
 *     travel, so the card is complete the moment the stage pins.
 *   hold — one viewport of pin. The type block and the photo drift a few
 *     pixels against each other, the card breathes 0.4%; nothing else moves.
 *   handoff — the section scrolls away whole, straight onto the video list.
 *
 * The shell is only the container and the hold's origin; the card inside owns
 * the hold scale. The reduced-motion pass is the finished card: no pin, no
 * transforms, no hidden states.
 */
export function TitleCard() {
  const rootRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const root = rootRef.current;
    if (!root) return;

    const q = (sel: string) => root.querySelector<HTMLElement>(sel);
    const shell = q("[data-card-shell]");
    const card = q("[data-card]");
    const type = q("[data-card-type]");
    const wordmark = q("[data-card-wordmark]");
    const tagline = q("[data-card-tagline]");
    const media = q("[data-card-media]");
    const photo = q("[data-card-photo]");
    const develop = q("[data-card-develop]");
    const labels = Array.from(
      root.querySelectorAll<HTMLElement>("[data-card-label]"),
    );
    if (
      !shell ||
      !card ||
      !type ||
      !wordmark ||
      !tagline ||
      !media ||
      !photo ||
      !develop
    ) {
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    /* compose — spent on the section's entry travel, which is also the stretch
       the card spends riding up over the intro panel, so the card is finished
       the moment the stage pins.

       The card itself does not fade: it is the opaque panel doing the
       covering. Everything printed on it fades in — except the photograph,
       which is never faded (a fading photograph reads as a slideshow) and
       instead develops: clipped down from the seam while the black wash over
       it lifts. */
    const compose = gsap.timeline({
      scrollTrigger: {
        trigger: root,
        start: "top bottom",
        end: "top top",
        scrub: 0.8,
        invalidateOnRefresh: true,
      },
    });

    /* The printed beats sit late in the cover on purpose. The card spends the
       first half of its travel still off-screen or showing only black stage,
       so a fade that ran from the start would be finished before the type was
       ever in the viewport. Starting the labels as the red field enters and
       the wordmark as its cap line clears the fold means the visitor watches
       the card being printed as it lands.

       immediateRender is off on the printed type: the resting hidden state is
       the server markup (opacity 0 in the JSX), so at progress 0 nothing is
       written at all. A from-state written by GSAP gets cleared again after
       hydration for a staggered target that has not started yet, which left
       the second label visible before its beat. */
    compose
      .fromTo(
        labels,
        { y: -6, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.4,
          stagger: 0.06,
          ease: "power2.out",
          immediateRender: false,
        },
        0.28,
      )
      .fromTo(
        wordmark,
        { opacity: 0 },
        { opacity: 1, duration: 0.55, ease: "power2.out", immediateRender: false },
        0.34,
      )
      .fromTo(
        media,
        { clipPath: "inset(0 0 100% 0)" },
        {
          clipPath: "inset(0 0 0% 0)",
          duration: 0.55,
          ease: "power2.inOut",
        },
        0.3,
      )
      .fromTo(
        photo,
        { scale: 1.1 },
        { scale: 1, duration: 0.6, ease: "power2.out" },
        0.3,
      )
      .fromTo(
        develop,
        { opacity: 1 },
        { opacity: 0, duration: 0.55, ease: "power1.out" },
        0.34,
      )
      .fromTo(
        tagline,
        { y: 6, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.32, ease: "power2.out", immediateRender: false },
        0.62,
      );

    /* hold — one viewport of pin, differential drift only */
    const hold = gsap.timeline({
      scrollTrigger: {
        trigger: root,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.6,
        invalidateOnRefresh: true,
      },
    });

    hold
      .to(type, { y: -6, ease: "none", duration: 1 }, 0)
      .to(photo, { yPercent: -2.4, ease: "none", duration: 1 }, 0)
      .to(card, { scale: 1.004, ease: "none", duration: 1 }, 0);

    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) ScrollTrigger.refresh();
    });

    return () => {
      alive = false;
      compose.scrollTrigger?.kill();
      compose.kill();
      hold.scrollTrigger?.kill();
      hold.kill();
      // strip exactly the inline styles the scrubs wrote
      gsap.set(
        [shell, card, type, wordmark, tagline, media, photo, develop, ...labels],
        { clearProps: "all" },
      );
      // …and put the server paint back. This cleanup also runs between effect
      // passes in development, where a bare clearProps would strip the JSX's
      // hidden state: React never re-applies a style prop it has already
      // rendered, so the card would come back fully printed before its beat.
      // A live switch to reduced motion is the one case where the finished
      // card is the wanted state, so the guard reads the media query itself
      // rather than the closed-over `reduced`.
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.set([wordmark, tagline, ...labels], { opacity: 0 });
      gsap.set(media, { clipPath: "inset(0 0 100% 0)" });
      gsap.set(photo, { scale: 1.1 });
      gsap.set(develop, { opacity: 1 });
    };
  }, [reduced]);

  /* the server paint is the compose's first frame, so nothing can flash into
     place after hydration; reduced motion paints the finished card.
     The card itself carries no hidden state: it is the panel that rides up
     over the intro, so it has to be solid from the first pixel of that
     travel. Only what is printed on it waits to be revealed. */
  const labelHidden = reduced ? undefined : { opacity: 0 };
  const mediaHidden = reduced
    ? undefined
    : { clipPath: "inset(0 0 100% 0)" };

  return (
    <section
      ref={rootRef}
      data-hero-scrub=""
      data-title-card=""
      aria-label="DrishyaKosh — the archive's opening card"
      className={`title-card-stage relative isolate z-20 ${
        reduced ? "min-h-[100svh]" : "min-h-[200svh]"
      }`}
    >
      <div className="sticky top-0 flex h-[100svh] w-full items-center justify-center overflow-hidden">
        <h1 className="sr-only">
          DrishyaKosh — a personal archive of moving pictures, curated by
          Hardeep Dilip Shetty. If it&rsquo;s on here, it&rsquo;s worth the
          watch.
        </h1>

        <div data-card-shell="" className="title-card-shell">
          <article data-card="" className="title-card">
            {/* the red type field */}
            <div className="title-card-red">
              <div className="title-card-labels">
                <span
                  data-card-label=""
                  aria-hidden
                  className="title-card-label"
                  style={labelHidden}
                >
                  CURATED TASTED
                </span>
                <span
                  data-card-label=""
                  aria-hidden
                  className="title-card-label title-card-label--numeral"
                  style={labelHidden}
                >
                  ESTB. MMXXVI
                </span>
              </div>

              <div data-card-type="" className="title-card-type">
                <div data-card-wordmark="" style={labelHidden}>
                  <svg
                    className="title-card-wordmark"
                    viewBox="0 0 1000 105"
                    role="presentation"
                    focusable="false"
                    aria-hidden
                  >
                    <text
                      x="0"
                      y="101"
                      textLength="1000"
                      lengthAdjust="spacingAndGlyphs"
                      fill="currentColor"
                      style={{
                        fontFamily: "var(--font-quote)",
                        fontSize: "150px",
                      }}
                    >
                      DRISHYAKOSH
                    </text>
                  </svg>
                </div>

                <p
                  data-card-tagline=""
                  className="title-card-tagline"
                  style={labelHidden}
                >
                  IF IT&rsquo;S ON HERE. IT&rsquo;S WORTH THE WATCH
                </p>
              </div>
            </div>

            {/* the plate */}
            <div data-card-media="" className="title-card-photo" style={mediaHidden}>
              <picture>
                <source
                  type="image/avif"
                  srcSet="/hero/curated-frame@2x.avif"
                />
                <source
                  type="image/webp"
                  srcSet="/hero/curated-frame@2x.webp"
                />
                <img
                  data-card-photo=""
                  src="/hero/curated-frame@2x.webp"
                  alt="A lone figure seen from behind at the water's edge, printed in red and black"
                  width={2426}
                  height={548}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  style={
                    reduced ? undefined : { transform: "scale(1.1)" }
                  }
                />
              </picture>
              {/* the black wash the photo develops out of */}
              <span
                data-card-develop=""
                aria-hidden
                className="title-card-develop"
                style={reduced ? undefined : { opacity: 1 }}
              />
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
