"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { useLenisInstance } from "@/lib/smooth-scroll";
import { onIntroDone } from "@/lib/introGate";
import { WordsStagger } from "@/components/WordsStagger";

/**
 * Prelude — the pre-hero introduction (ADR-0007).
 *
 * One beat panel between the intro overlay and the Opening Card (ADR-0017):
 * the curator says hello, a portrait arrives dead centre, collage nodes land
 * around it, and "WELCOME TO" closes the beat — the card's red type field
 * takes over below (site mark left, the page's one nav shortcut right).
 *
 * The card rides *over* this panel (ADR-0018). When the intro fits the screen
 * the panel pins for one viewport and the black stage climbs it; the elements
 * here drift a little against each other over that same span, then the card
 * has the screen. On a phone, where the intro is taller than the viewport,
 * and under reduced motion, the panel just scrolls.
 *
 * Motion borrows Spell UI's blur-reveal / words-stagger techniques but runs
 * on the house GSAP engine. Chrome, "Hello there", the smiley, the portrait
 * ride one master timeline; every run of prose (name, copy, "Welcome to")
 * is a <WordsStagger> with its own delay. Both are gated on
 * started directly on session
 * replays, where the overlay never runs). The Threshold is the exception to
 * the drift: it stays put so "WELCOME TO" holds at the bottom edge while the
 * stage covers it.
 *
 * Every hidden state is in the server markup (inline style), never applied
 * post-hydration — otherwise the SSR paint shows the finished piece first
 * (that is how the label used to appear before everything else).
 *
 * Crispness: every transient `filter: blur()` is cleared when its reveal
 * ends — a resting `blur(0px)` keeps the element on its own filter surface
 * and softens the text inside it.
 *
 * reduced motion: static accounting — everything visible, no timeline, no
 * drift.
 */
export function Prelude() {
  const rootRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const lenis = useLenisInstance();

  /* Should the card ride over this panel? Only if the panel is one viewport
     tall — that is, if the intro fits the screen. Measured, not guessed: on a
     phone the intro is ~40% taller than the viewport, and pinning it would
     park its last lines under the incoming card where nobody could read
     them. Reduced motion gets no pin either: a scroll-locked panel is exactly
     the kind of scroll-driven movement that setting exists to remove, so
     there the intro simply scrolls. The attribute moves both sections
     (globals.css), so flipping it never moves the card: its top stays at the
     panel's natural height. */
  useEffect(() => {
    const panel = rootRef.current?.firstElementChild as HTMLElement | null;
    if (!panel) return;
    const root = document.documentElement;
    let frame = 0;

    const apply = (on: boolean) => {
      if (on === ("introCover" in root.dataset)) return;
      if (on) root.dataset.introCover = "";
      else delete root.dataset.introCover;
      // the flip changes the document's height, so the scrubs must re-measure
      requestAnimationFrame(() => ScrollTrigger.refresh());
    };

    const measure = () => {
      frame = 0;
      // scrollHeight, not offsetHeight: once the cover is on, the panel is
      // pinned to exactly one viewport and offsetHeight would always "fit"
      apply(!reduced && panel.scrollHeight <= window.innerHeight + 1);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(panel);
    window.addEventListener("resize", schedule);
    document.fonts?.ready.then(schedule);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
      delete root.dataset.introCover;
    };
  }, [reduced]);

  useEffect(() => {
    const root = rootRef.current;

    // water-tight reduced account: wipe any gsap residue from a committed
    // pre-reduced pass (hydration runs the effect with the server snapshot
    // first, which can land the initial hidden states), then bail static
    if (reduced) {
      gsap.set(
        root?.querySelectorAll(
          "[data-prelude-in], [data-prelude-node], [data-prelude-drift]",
        ) ?? [],
        { clearProps: "all" },
      );
      return;
    }
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);

    const cleanups: Array<() => void> = [];

    let started = false;
    const tl = gsap.timeline({
      paused: true,
      defaults: { ease: "power2.out" },
    });
    const start = () => {
      if (started || tl.progress() > 0) return;
      started = true;
      tl.play();
    };

    // per-element drift while the card rides over the panel — same span for
    // every element, different distances = differential depth. The span is
    // the half of the section the panel is pinned for, so the drift is over
    // exactly when the card has the screen. Distances are data-prelude-drift,
    // in yPercent of the element itself. Scoped to this section: selector
    // strings outside a scope are global.
    gsap.utils.toArray<HTMLElement>("[data-prelude-drift]", root).forEach((el) => {
      const dist = Number(el.dataset.preludeDrift ?? "-12");
      const tw = gsap.fromTo(
        el,
        { yPercent: 0 },
        {
          yPercent: dist,
          ease: "none",
          scrollTrigger: {
            trigger: root,
            start: "top top",
            end: "50% top",
            scrub: 0.8,
            invalidateOnRefresh: true,
          },
        },
      );
      cleanups.push(() => {
        tw.scrollTrigger?.kill();
        tw.kill();
      });
    });

    // arrival — initial states. The server markup already renders every one
    // of these hidden (see `fade` below); re-asserting them here just re-arms
    // the timeline after a Strict Mode remount.
    gsap.set(root.querySelectorAll("[data-prelude-in]"), {
      opacity: 0,
      y: 10,
      filter: "blur(10px)",
    });
    gsap.set(root.querySelectorAll("[data-prelude-node]"), {
      opacity: 0,
      scale: 0.92,
    });
    const firsts = root.querySelectorAll("[data-prelude-first]");
    const nodes = root.querySelectorAll("[data-prelude-node]");
    const card = root.querySelector<HTMLElement>("[data-prelude-card]");

    // the words land first ("Hello", "there"), and the smiley arrives with
    // them as the third piece of the label
    tl.to(
      firsts,
      {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        duration: 0.6,
        stagger: 0.1,
      },
      0,
    )
      .to(
        card,
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          rotate: -0.5,
          duration: 0.85,
          ease: "power3.out",
        },
        0.7,
      )
      .to(
        nodes,
        {
          opacity: (i, el) =>
            Number((el as HTMLElement).dataset.preludeNodeOpacity ?? "1"),
          scale: 1,
          duration: 0.7,
          stagger: 0.07,
        },
        1.3,
      );

    // revealed — drop the resting blur(0px) so the text rasterises crisp
    tl.eventCallback("onComplete", () => {
      gsap.set(root.querySelectorAll("[data-prelude-in]"), {
        clearProps: "filter",
      });
    });

    cleanups.push(() => {
      tl.kill();
    });

    // hand-off from the intro overlay: start when it's gone — either the
    // overlay already finished this session (no event will come) or fires
    cleanups.push(onIntroDone(start));

    return () => cleanups.forEach((fn) => fn());
  }, [reduced]);

  // the copy's underline draws itself once the last word has landed
  const drawUnderline = () => {
    if (reduced) return;
    const mark = rootRef.current?.querySelector<HTMLElement>("[data-scribble]");
    if (!mark) return;
    gsap.to(mark, { "--ul": 1, duration: 0.7, ease: "power2.out" });
  };

  const goToArchive = () => {
    const main = document.querySelector("main");
    if (!main) return;
    const top = window.scrollY + main.getBoundingClientRect().top;
    if (lenis) {
      lenis.scrollTo(top, { duration: 1.4 });
    } else {
      window.scrollTo({ top, behavior: "auto" });
    }
  };

  // pre-effect paint guard: dark until the timeline takes over (reduced
  // motion users get everything visible statically)
  const fade = reduced ? undefined : 0;
  return (
    <section
      ref={rootRef}
      id="prelude"
      aria-label="Introduction"
      className="prelude relative isolate z-10 bg-landing"
    >
      {/* The card below rides over this panel, and the panel stays put for
          exactly that one viewport of travel (see the `data-intro-cover`
          rules in globals.css). That only happens when the panel fits the
          screen; a phone's intro is taller than the viewport, so there it
          just scrolls. */}
      <div className="prelude-panel flex min-h-[100svh] flex-col px-6 pt-[calc(var(--nav-top)+env(safe-area-inset-top,0px))] pb-8 md:px-10">
        {/* corner chrome — decorative site mark left, the page's one nav
            shortcut right (ADR-0007) */}
        <header className="flex h-11 items-center justify-between md:h-16">
          <p
            aria-hidden
            data-prelude-in=""
            data-prelude-first=""
            className="font-display text-[0.72rem] leading-none font-medium tracking-[0.16em] text-bone uppercase md:text-[1.05rem] md:tracking-[0.26em]"
            style={{ opacity: fade }}
          >
            Drishyakosh
          </p>
          {/* solid bone pill + signal-red arrow disc: the same ink / bone / red
              grammar as the hero below, and as tall as the centre mark */}
          <button
            type="button"
            onClick={goToArchive}
            data-prelude-in=""
            data-prelude-first=""
            className="group inline-flex h-11 items-center gap-2 rounded-full bg-bone ps-3.5 pe-1.5 font-display text-[0.64rem] leading-none font-medium tracking-[0.16em] text-ink uppercase transition-[background-color,scale] duration-[180ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-signal active:scale-[0.97] md:h-12 md:gap-4 md:ps-6 md:pe-1.5 md:text-[0.82rem] md:tracking-[0.22em]"
            style={{ opacity: fade }}
          >
            Archive
            <span className="grid size-8 place-items-center rounded-full bg-ink text-bone transition-colors duration-200 group-hover:text-signal md:size-9">
              <svg
                aria-hidden
                viewBox="0 0 16 16"
                fill="none"
                className="size-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-y-0.5"
              >
                <path
                  d="M8 2.5V13M3 8.5L8 13.5L13 8.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </button>
        </header>

        {/* the beat: hello → portrait → name → copy. The vertical padding is
            fluid so the panel still fits one screen on a short laptop — it has
            to fit, or the card can't ride over it (see data-intro-cover) */}
        <div className="flex flex-1 items-center justify-center py-[clamp(0.75rem,3svh,2.5rem)]">
          <div className="grid w-full max-w-[74rem] grid-cols-1 items-center gap-12 lg:grid-cols-[1fr_auto_1fr] lg:gap-8">
            {/* name — left of the portrait on desktop */}
            <p
              data-prelude-drift="-22"
              className="order-2 text-bone lg:order-1 lg:justify-self-end lg:text-right"
            >
              <WordsStagger
                delay={1.1}
                className="block -me-[0.14em] font-hand text-[clamp(1.35rem,2.4vw,2rem)] text-signal"
              >
                i am
              </WordsStagger>
              <WordsStagger
                delay={1.25}
                stagger={0.12}
                speed={0.6}
                className="mt-2 block -me-[0.12em] font-hand text-[clamp(2.1rem,4vw,3.4rem)] leading-[1.04]"
              >
                Hardeep
                <br />
                Dilip Shetty
              </WordsStagger>
            </p>

            {/* portrait figure with collage nodes */}
            <figure
              data-prelude-drift="-8"
              className="relative mx-auto order-1 lg:order-2"
            >
              <p className="relative z-10 mb-3 flex items-start justify-center gap-2 md:mb-4">
                <span className="sr-only">Hello there</span>
                <span
                  aria-hidden
                  data-prelude-first=""
                  className="-rotate-6 font-hand text-[clamp(1.3rem,2.4vw,2rem)] text-signal"
                  style={{ opacity: fade }}
                >
                  Hello
                </span>
                <span
                  aria-hidden
                  data-prelude-first=""
                  className="-rotate-2 font-hand text-[clamp(1.3rem,2.4vw,2rem)] text-signal"
                  style={{ opacity: fade }}
                >
                  there
                </span>
                {/* the ruby smiley sits beside the label in place of the old
                    hand-drawn arrow. It is decorative; the sr-only line above
                    carries the accessible name */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  aria-hidden
                  data-prelude-first=""
                  src="/hero/ruby-smiley.webp"
                  alt=""
                  width={192}
                  height={192}
                  loading="eager"
                  decoding="async"
                  className="-mt-1 ms-1 size-10 rotate-6 object-contain md:size-12"
                  style={{ opacity: fade }}
                />
              </p>

              <div
                data-prelude-in=""
                data-prelude-card=""
                className="relative"
                style={{ opacity: fade }}
              >
                {/* tape strips */}
                <span
                  aria-hidden
                  data-prelude-node=""
                  className="absolute -top-3 left-8 z-20 block h-6 w-24 rotate-[-7deg] bg-bone/30"
                />
                <span
                  aria-hidden
                  data-prelude-node=""
                  className="absolute -right-6 -bottom-4 z-20 block h-6 w-20 rotate-[6deg] bg-bone/25"
                />
                {/* hand-drawn 8-point star on the bottom-left corner */}
                <svg
                  aria-hidden
                  data-prelude-node=""
                  className="absolute -bottom-5 -left-7 z-20 h-14 w-14"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M12 1.5V22.5M1.5 12H22.5M4.7 4.7L19.3 19.3M19.3 4.7L4.7 19.3"
                    stroke="var(--color-signal)"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>

                <div className="relative z-10 w-[min(19rem,66vw)] overflow-hidden rounded-[1.9rem] border border-bone/25 shadow-paper md:w-[21rem]">
                  <picture>
                    <source
                      type="image/avif"
                      srcSet="/curator-portrait@2x.avif"
                    />
                    <source
                      type="image/webp"
                      srcSet="/curator-portrait@2x.webp"
                    />
                    <img
                      src="/curator-portrait@2x.webp"
                      alt="Hardeep Dilip Shetty, smiling in front of a massive tree"
                      width={1400}
                      height={1750}
                      loading="eager"
                      className="portrait-grade block aspect-4/5 w-full object-cover"
                    />
                  </picture>
                </div>
              </div>
            </figure>

            {/* copy — right of the portrait on desktop */}
            <p
              data-prelude-drift="-18"
              className="order-3 mx-auto max-w-[30rem] text-pretty leading-[1.6] text-bone lg:order-3 lg:mx-0"
            >
              <WordsStagger
                delay={1.7}
                stagger={0.04}
                onComplete={drawUnderline}
              >
                I spend an unreasonable amount of time watching YouTube, which
                often lands me on a lot of{" "}
                <span className="font-hand text-[1.3em] leading-none text-amber">
                  gems.
                </span>{" "}
                I&nbsp;usually just send the links to my friends and get done
                with it. Then I&nbsp;thought, how about I&nbsp;make a curated
                collection of{" "}
                {/* --ul: 0 in the server markup, so the line can't exist
                    before the words do; drawUnderline() takes it to 1 */}
                <span
                  data-scribble=""
                  className="scribble-underline font-hand text-[1.35em] leading-none text-amber"
                  style={{ "--ul": reduced ? 1 : 0 } as CSSProperties}
                >
                  these goldies?
                </span>
              </WordsStagger>
            </p>
          </div>
        </div>

        {/* last beat — the panel's parting line, and no drift on purpose: it
            holds at the bottom edge so the card's stage can ride up over it.
            It sits at rest (the panel completes itself before you scroll);
            gating it on the first scroll would have the card eat it mid-word,
            because the stage covers the bottom edge within the first notch */}
        <div data-prelude-welcome="" className="text-center">
          <p className="font-display text-[clamp(1.35rem,3.2vw,2.2rem)] tracking-[0.18em] text-bone uppercase">
            {/* ps = the trailing letter-spacing, so the line centres
                optically. Lands after the copy has finished its cascade. */}
            <WordsStagger delay={3.2} stagger={0.14} className="block ps-[0.18em]">
              Welcome to
            </WordsStagger>
          </p>
        </div>
      </div>
    </section>
  );
}
