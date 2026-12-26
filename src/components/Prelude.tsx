'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { useLenisInstance } from '@/lib/smooth-scroll';
import { onIntroDone } from '@/lib/introGate';
import { WordsStagger } from '@/components/WordsStagger';

const CURTAIN_STRIPS = [0, 1, 2, 3, 4, 5] as const;

/** Split a string into word spans for unhurried arrival reveals on Panels 2 and 3. */
function RevealWords({
  text,
  group,
  className,
}: {
  text: string;
  group: 'p2-a' | 'p2-b' | 'p3';
  className?: string;
}): ReactNode {
  return text.split(/([ \t\r\n]+)/).map((part, idx) =>
    part === '' ? null : /^[ \t\r\n]+$/.test(part) ? (
      part
    ) : (
      <span
        key={`${group}-${idx}-${part}`}
        data-reveal-word={group}
        className={`prelude-word ${className ?? ''}`}
      >
        {part}
      </span>
    ),
  );
}

/**
 * Prelude — Act I maroon landing + panoramic vintage theater entrance (Phase 2).
 *
 * Panel 1 sits on the pure printed deep-maroon ground (#3b0f16) with five
 * calm arrival beats:
 *   1. Corner chrome (Drishyakosh wordmark + Archive pill)
 *   2. "Hello there" + framed curator portrait
 *   3. "i am Hardeep Dilip Shetty"
 *   4. Full opening sentence ("I spend an unreasonable amount of time watching YouTube")
 *   5. "Scroll to enter" cue at the bottom (last)
 *
 * On scroll from Panel 1 -> Panel 2, the panoramic vintage theater interior
 * sweeps in from right to left like stepping through cinema curtains into the
 * hushed lobby (living tungsten sconce glow + ticket counter), then pans to
 * the screening-room doors and flickering 35mm projector beam on Panel 3.
 *
 * Panel 2 and Panel 3 text reveals are triggered on slide arrival (never
 * pre-played off-screen) so every word cascades unhurriedly from muted ghost
 * opacity into full bone white and warm amber right in front of the viewer.
 */
export function Prelude() {
  const rootRef = useRef<HTMLElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const curtainBusyRef = useRef(false);
  const [curtainActive, setCurtainActive] = useState(false);
  const reduced = useReducedMotion();
  const lenis = useLenisInstance();

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const publishStops = () => {
      const travel =
        reduced || window.innerWidth < 768 ? 0 : Math.max(0, root.offsetHeight - window.innerHeight);
      if (travel > 40) {
        root.dataset.preludeStops = JSON.stringify([0, Math.round(travel * 0.5), Math.round(travel)]);
      } else {
        delete root.dataset.preludeStops;
      }
    };

    publishStops();

    if (reduced) {
      const targets = root.querySelectorAll(
        '[data-prelude-in], [data-prelude-chrome], [data-prelude-greeting], [data-prelude-card], [data-prelude-scroll-cue], [data-prelude-track], [data-prelude-sticky], [data-prelude-pano], [data-prelude-pano-wrap], [data-reveal-word]',
      );
      if (targets.length) {
        gsap.set(targets, { clearProps: 'all' });
      }
      return;
    }

    // Pause decorative theater lamp flicker whenever Prelude is scrolled offscreen.
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => {
          root.dataset.preludeVisible = entry?.isIntersecting ? '1' : '0';
        },
        { rootMargin: '120px 0px' },
      );
      observer.observe(root);
    }

    gsap.registerPlugin(ScrollTrigger);

    let introCleanup: (() => void) | null = null;
    const ctx = gsap.context(() => {
      let started = false;
      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: 'power2.out' },
      });

      const start = () => {
        if (started || tl.progress() > 0) return;
        started = true;
        tl.play();
      };

      const ins = root.querySelectorAll('[data-prelude-in]');
      const chrome = root.querySelectorAll('[data-prelude-chrome]');
      const greeting = root.querySelectorAll('[data-prelude-greeting]');
      const card = root.querySelector<HTMLElement>('[data-prelude-card]');
      const scrollCue = root.querySelector<HTMLElement>('[data-prelude-scroll-cue]');

      if (ins.length) {
        gsap.set(ins, {
          opacity: 0,
          y: 10,
          filter: 'blur(10px)',
        });
      }

      // 1. Drishyakosh wordmark + Archive pill
      if (chrome.length) {
        tl.to(
          chrome,
          {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            duration: 0.55,
            stagger: 0.08,
          },
          0,
        );
      }

      // 2. "Hello there" + framed portrait card
      if (greeting.length) {
        tl.to(
          greeting,
          {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            duration: 0.5,
            stagger: 0.08,
          },
          0.42,
        );
      }

      if (card) {
        tl.to(
          card,
          {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            rotate: -0.5,
            duration: 0.78,
            ease: 'power3.out',
          },
          0.56,
        );
      }

      // 3. Name ("i am Hardeep Dilip Shetty") -> WordsStagger delay 1.15s
      // 4. First sentence ("I spend an unreasonable amount of time watching YouTube") -> WordsStagger delay 1.75s
      // 5. "Scroll to enter" cue arrives last
      if (scrollCue) {
        tl.to(
          scrollCue,
          {
            opacity: 1,
            y: 0,
            filter: 'blur(0px)',
            duration: 0.55,
            ease: 'power2.out',
          },
          2.55,
        );
      }

      tl.eventCallback('onComplete', () => {
        const revealed = root.querySelectorAll('[data-prelude-in]');
        if (revealed.length) {
          gsap.set(revealed, { clearProps: 'filter' });
        }
      });

      introCleanup = onIntroDone(start);

      // Desktop/tablet (>= 768px): Panel 1 starts on pure solid maroon (#3b0f16).
      // Scrolling sweeps the panoramic theater interior in from right to left,
      // and each panel plays an unhurried word-by-word arrival timeline once
      // the slide actually arrives in view.
      const mm = gsap.matchMedia();
      mm.add('(min-width: 768px)', () => {
        const sticky = root.querySelector<HTMLElement>('[data-prelude-sticky]');
        const track = root.querySelector<HTMLElement>('[data-prelude-track]');
        const panoWrap = root.querySelector<HTMLElement>('[data-prelude-pano-wrap]');
        const pano = root.querySelector<HTMLElement>('[data-prelude-pano]');
        const progressBar = root.querySelector<HTMLElement>('[data-prelude-progress]');
        const p2Lead = root.querySelectorAll<HTMLElement>('[data-reveal-word="p2-a"]');
        const p2Sub = root.querySelectorAll<HTMLElement>('[data-reveal-word="p2-b"]');
        const p3Words = root.querySelectorAll<HTMLElement>('[data-reveal-word="p3"]');
        const scribble = root.querySelector<HTMLElement>('[data-scribble]');
        if (!sticky || !track) return;

        publishStops();

        // Resting muted ghost state before each slide arrives (pure GPU
        // opacity + transform — zero per-word Gaussian blur passes)
        const resetPanel2 = () => {
          if (p2Lead.length) gsap.set(p2Lead, { opacity: 0.14, y: 10 });
          if (p2Sub.length) gsap.set(p2Sub, { opacity: 0.12, y: 8 });
        };
        const resetPanel3 = () => {
          if (p3Words.length) gsap.set(p3Words, { opacity: 0.14, y: 10 });
          if (scribble) gsap.set(scribble, { '--ul': 0 });
        };

        resetPanel2();
        resetPanel3();

        // Dedicated unhurried arrival timeline for Panel 2 (plays ON arrival)
        const p2Tl = gsap.timeline({ paused: true });
        if (p2Lead.length) {
          p2Tl.to(
            p2Lead,
            {
              opacity: 1,
              y: 0,
              duration: 0.72,
              stagger: 0.068,
              ease: 'power2.out',
            },
            0.12,
          );
        }
        if (p2Sub.length) {
          p2Tl.to(
            p2Sub,
            {
              opacity: 1,
              y: 0,
              duration: 0.62,
              stagger: 0.045,
              ease: 'power2.out',
            },
            0.72,
          );
        }

        // Dedicated unhurried arrival timeline for Panel 3 (plays ON arrival)
        const p3Tl = gsap.timeline({ paused: true });
        if (p3Words.length) {
          p3Tl.to(
            p3Words,
            {
              opacity: 1,
              y: 0,
              duration: 0.72,
              stagger: 0.068,
              ease: 'power2.out',
            },
            0.14,
          );
        }
        if (scribble) {
          p3Tl.to(
            scribble,
            {
              '--ul': 1,
              duration: 0.78,
              ease: 'power2.out',
            },
            0.94,
          );
        }

        let p2Played = false;
        let p3Played = false;

        const hTl = gsap.timeline({
          scrollTrigger: {
            trigger: root,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.6,
            invalidateOnRefresh: true,
            onRefresh: publishStops,
            onUpdate: (self) => {
              const p = self.progress;

              // Trigger Panel 2 word cascade as Panel 2 arrives in view
              if (p >= 0.36 && !p2Played) {
                p2Played = true;
                p2Tl.restart(true);
              } else if (p < 0.16 && p2Played) {
                p2Played = false;
                p2Tl.pause(0);
                resetPanel2();
              }

              // Trigger Panel 3 word cascade as Panel 3 arrives in view
              if (p >= 0.82 && !p3Played) {
                p3Played = true;
                p3Tl.restart(true);
              } else if (p < 0.62 && p3Played) {
                p3Played = false;
                p3Tl.pause(0);
                resetPanel3();
              }
            },
          },
        });

        // 3 horizontal panels: Panel 1 (0%) -> Panel 2 (50%) -> Panel 3 (100%)
        hTl.fromTo(
          track,
          { xPercent: 0 },
          { xPercent: -66.6667, ease: 'none', duration: 1 },
          0,
        );

        // Panel 1 is pure solid maroon (#3b0f16). As you scroll into Panel 2,
        // the panoramic theater interior sweeps in cleanly from right to left.
        if (panoWrap) {
          hTl.fromTo(
            panoWrap,
            { clipPath: 'inset(0% 0% 0% 100%)', opacity: 0.2 },
            { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, ease: 'power2.out', duration: 0.48 },
            0.04,
          );
        }

        // Panoramic theater pans across ticket counter (Panel 2) -> screening
        // doors & golden 35mm projector beam (Panel 3)
        if (pano) {
          hTl.fromTo(
            pano,
            { xPercent: -12, scale: 1.04 },
            { xPercent: -42.85, scale: 1, ease: 'none', duration: 1 },
            0,
          );
        }

        // Subtle darkroom ground shift behind the theater interior
        hTl
          .fromTo(
            sticky,
            { backgroundColor: '#3b0f16' },
            { backgroundColor: '#2c1610', ease: 'none', duration: 0.5 },
            0,
          )
          .to(sticky, { backgroundColor: '#24090e', ease: 'none', duration: 0.5 }, 0.5);

        if (progressBar) {
          hTl.fromTo(progressBar, { scaleX: 0 }, { scaleX: 1, ease: 'none', duration: 1 }, 0);
        }
      });

      // Mobile (< 768px): vertical stack with unhurried scroll-triggered reveals
      mm.add('(max-width: 767px)', () => {
        publishStops();
        const words = root.querySelectorAll<HTMLElement>('[data-reveal-word]');
        const scribble = root.querySelector<HTMLElement>('[data-scribble]');
        if (words.length) {
          gsap.set(words, { clearProps: 'opacity,transform,filter' });
        }
        if (scribble) {
          gsap.fromTo(
            scribble,
            { '--ul': 0 },
            {
              '--ul': 1,
              duration: 0.7,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: scribble,
                start: 'top 85%',
                once: true,
              },
            },
          );
        }
      });
    }, root);

    return () => {
      observer?.disconnect();
      introCleanup?.();
      ctx.revert();
    };
  }, [reduced]);

  const jumpToArchiveImmediate = useCallback(() => {
    const archive = document.querySelector<HTMLElement>('#section-carousel');
    const main = document.querySelector<HTMLElement>('main');
    const rawStart = archive?.dataset.archiveStart ? Number(archive.dataset.archiveStart) : NaN;
    const target = Number.isFinite(rawStart)
      ? rawStart
      : main
        ? Math.round(window.scrollY + main.getBoundingClientRect().top)
        : window.innerHeight;

    if (lenis) {
      lenis.scrollTo(target, { immediate: true });
    } else {
      window.scrollTo({ top: target, behavior: 'auto' });
    }
  }, [lenis]);

  const goToArchive = useCallback(() => {
    if (reduced) {
      jumpToArchiveImmediate();
      return;
    }
    if (curtainBusyRef.current) return;
    curtainBusyRef.current = true;
    setCurtainActive(true);

    requestAnimationFrame(() => {
      const overlay = curtainRef.current;
      const strips = overlay?.querySelectorAll<HTMLElement>('[data-curtain-strip]');
      if (!overlay || !strips?.length) {
        curtainBusyRef.current = false;
        setCurtainActive(false);
        jumpToArchiveImmediate();
        return;
      }

      gsap.set(strips, { yPercent: 105 });
      const tl = gsap.timeline({
        onComplete: () => {
          curtainBusyRef.current = false;
          setCurtainActive(false);
        },
      });

      // 1. 6 vertical 35mm cinema strips rise staggered from bottom to cover screen
      tl.to(strips, {
        yPercent: 0,
        duration: 0.46,
        stagger: 0.045,
        ease: 'power3.out',
      })
        // 2. While covered, jump silently to The Archive top (DK-001)
        .add(() => {
          jumpToArchiveImmediate();
        })
        // 3. Roll strips upward off the top edge like a cinema curtain raiser
        .to(
          strips,
          {
            yPercent: -105,
            duration: 0.48,
            stagger: 0.04,
            ease: 'power3.in',
          },
          '+=0.08',
        );
    });
  }, [reduced, jumpToArchiveImmediate]);

  const fade = reduced ? undefined : 0;

  return (
    <>
      <section
        ref={rootRef}
        id="prelude"
        aria-label="Introduction"
        className="prelude relative isolate z-10 bg-landing"
      >
        <div
          data-prelude-sticky=""
          className="prelude-sticky relative flex flex-col bg-landing"
        >
          {/* Panoramic vintage theater interior — hidden on Panel 1, sweeps in
              from right to left on scroll with living tungsten lamp flicker */}
          <div
            data-prelude-pano-wrap=""
            className="prelude-pano-wrap"
            aria-hidden="true"
          >
            <div data-prelude-pano="" className="prelude-pano-stage">
              {/* eslint-disable-next-line @next/next/no-img-element
                  -- full-bleed panoramic background plate paired with CSS parallax */}
              <img
                src="/prelude/theater-panorama.webp"
                alt=""
                width={1344}
                height={756}
                loading="eager"
                decoding="async"
                fetchPriority="low"
                className="prelude-pano-img"
              />
              {/* Living theater micro-animations: warm tungsten sconces &
                  recessed downlight shimmer + 35mm projector beam flicker */}
              <span className="prelude-lamp-glow prelude-lamp-sconce-l" />
              <span className="prelude-lamp-glow prelude-lamp-sconce-r" />
              <span className="prelude-lamp-glow prelude-lamp-counter" />
              <span className="prelude-beam-shimmer" />
            </div>
            <div className="prelude-pano-veil" />
          </div>

          <div className="prelude-tooth" aria-hidden="true" />

          <div data-prelude-track="" className="prelude-h-track relative z-10">
            {/* ── Panel 1: Curator Prelude (pure printed maroon #3b0f16) ──── */}
            <div className="prelude-panel flex min-h-[100svh] flex-col px-6 pt-[calc(var(--nav-top)+env(safe-area-inset-top,0px))] pb-12 md:px-10">
              <header className="flex h-11 items-center justify-between md:h-16">
                <p
                  aria-hidden
                  data-prelude-in=""
                  data-prelude-chrome=""
                  className="font-display text-[0.72rem] leading-none font-medium tracking-[0.16em] text-bone uppercase md:text-[1.05rem] md:tracking-[0.26em]"
                  style={{ opacity: fade }}
                >
                  Drishyakosh
                </p>
                <button
                  type="button"
                  onClick={goToArchive}
                  data-prelude-in=""
                  data-prelude-chrome=""
                  className="group inline-flex h-11 items-center gap-2 rounded-full bg-bone ps-3.5 pe-1.5 font-display text-[0.64rem] leading-none font-medium tracking-[0.16em] text-ink uppercase transition-[background-color,scale] duration-[180ms] ease-[var(--ease-out)] hover:bg-amber active:scale-[0.97] motion-reduce:active:scale-100 md:h-12 md:gap-4 md:ps-6 md:pe-1.5 md:text-[0.82rem] md:tracking-[0.22em]"
                  style={{ opacity: fade }}
                >
                  Archive
                  <span className="grid size-8 place-items-center rounded-full bg-ink text-bone transition-colors duration-200 group-hover:text-amber md:size-9">
                    <svg
                      aria-hidden
                      viewBox="0 0 16 16"
                      fill="none"
                      className="size-4 transition-transform duration-200 ease-[var(--ease-out)] group-hover:translate-y-0.5 motion-reduce:group-hover:translate-y-0"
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

              {/* Step 2 (Hello + Portrait), Step 3 (Name), Step 4 (Opening sentence) */}
              <div className="flex flex-1 items-center justify-center py-[clamp(0.75rem,3svh,2.5rem)]">
                <div className="grid w-full max-w-[74rem] grid-cols-1 items-center gap-10 lg:grid-cols-[1fr_auto_1fr] lg:gap-8">
                  <p className="order-2 text-bone lg:order-1 lg:justify-self-end lg:text-right">
                    <WordsStagger
                      delay={1.15}
                      className="block -me-[0.14em] font-hand hand-mark text-hand-mark text-[clamp(1.35rem,2.4vw,2rem)]"
                    >
                      i am
                    </WordsStagger>
                    <WordsStagger
                      delay={1.3}
                      stagger={0.12}
                      speed={0.58}
                      className="mt-2 block -me-[0.12em] font-hand text-[clamp(2.1rem,4vw,3.4rem)] leading-[1.04]"
                    >
                      Hardeep
                      <br />
                      Dilip Shetty
                    </WordsStagger>
                  </p>

                  <figure className="relative mx-auto order-1 lg:order-2">
                    <p className="relative z-10 mb-3 flex items-start justify-center gap-2 md:mb-4">
                      <span className="sr-only">Hello there</span>
                      <span
                        aria-hidden
                        data-prelude-in=""
                        data-prelude-greeting=""
                        className="-rotate-6 font-hand hand-mark text-hand-mark text-[clamp(1.3rem,2.4vw,2rem)]"
                        style={{ opacity: fade }}
                      >
                        Hello
                      </span>
                      <span
                        aria-hidden
                        data-prelude-in=""
                        data-prelude-greeting=""
                        className="-rotate-2 font-hand hand-mark text-hand-mark text-[clamp(1.3rem,2.4vw,2rem)]"
                        style={{ opacity: fade }}
                      >
                        there
                      </span>
                    </p>

                    <div
                      data-prelude-in=""
                      data-prelude-card=""
                      className="relative"
                      style={{ opacity: fade }}
                    >
                      <div className="relative w-[min(19rem,66vw)] md:w-[21rem]">
                        <div className="relative overflow-hidden rounded-[1.9rem] shadow-paper">
                          <picture>
                            <source type="image/avif" srcSet="/curator-portrait@2x.avif" />
                            <source type="image/webp" srcSet="/curator-portrait@2x.webp" />
                            <img
                              src="/curator-portrait@2x.webp"
                              alt="Hardeep Dilip Shetty, smiling in front of a massive tree"
                              width={1400}
                              height={1750}
                              loading="eager"
                              className="portrait-grade block aspect-4/5 w-full object-cover"
                            />
                          </picture>
                          {/* eslint-disable-next-line @next/next/no-img-element
                              -- the framed portrait is a fixed-size 3x overlay, not
                              content that next/image can size */}
                          <img
                            src="/portrait-frame@3x.webp"
                            alt=""
                            aria-hidden
                            width={1008}
                            height={1260}
                            className="pointer-events-none absolute inset-0 z-10 block h-full w-full select-none"
                          />
                          {/* eslint-disable-next-line @next/next/no-img-element
                              -- decorative rim scale; same reason as the frame above */}
                          <img
                            src="/portrait-scale@3x.webp"
                            alt=""
                            aria-hidden
                            width={36}
                            height={577}
                            className="pointer-events-none absolute top-1/2 right-[1.8%] z-20 h-[76.2%] w-[5.95%] -translate-y-1/2 select-none"
                          />
                        </div>
                      </div>
                    </div>
                  </figure>

                  <p className="order-3 mx-auto max-w-[26rem] text-pretty text-[clamp(1.05rem,1.45vw,1.28rem)] leading-[1.6] text-bone lg:order-3 lg:mx-0">
                    <WordsStagger delay={1.75} stagger={0.055}>
                      I spend an unreasonable amount of time watching YouTube
                    </WordsStagger>
                  </p>
                </div>
              </div>

              {/* Step 5: Scroll to enter arrives last */}
              <div
                data-prelude-in=""
                data-prelude-scroll-cue=""
                className="flex flex-col items-center gap-2.5 text-center"
                style={{ opacity: fade }}
              >
                <span className="font-meta text-[0.72rem] tracking-[0.28em] text-bone-dim uppercase">
                  Scroll to enter
                </span>
                <span aria-hidden className="prelude-cue-line" />
              </div>
            </div>

            {/* ── Panel 2: Asymmetric copy framed over the theater lobby wall ── */}
            <div className="prelude-story-panel flex min-h-[75svh] flex-col justify-start px-6 pt-[clamp(4.5rem,11svh,7.5rem)] pb-16 md:min-h-[100svh] md:px-16">
              <div className="mx-auto flex w-full max-w-[74rem] flex-col gap-10 md:gap-12">
                <p className="prelude-story-copy max-w-[44rem] text-left text-pretty text-[clamp(1.75rem,4.1vw,3.55rem)] leading-[1.14] tracking-[-0.02em] text-bone">
                  <RevealWords text="which often lands me on a lot of " group="p2-a" />
                  <span
                    data-reveal-word="p2-a"
                    className="prelude-word font-hand text-[1.24em] leading-none text-amber"
                  >
                    gems.
                  </span>
                </p>

                <p className="prelude-story-copy max-w-[27rem] self-start text-left text-pretty text-[clamp(1.05rem,1.65vw,1.38rem)] leading-[1.6] text-bone-dim md:self-end md:text-right">
                  <RevealWords
                    text="I usually just send the links to my friends and get done with it."
                    group="p2-b"
                  />
                </p>
              </div>
            </div>

            {/* ── Panel 3: Asymmetric copy framed cleanly left of the projector booth ── */}
            <div className="prelude-story-panel flex min-h-[75svh] flex-col justify-start px-6 pt-[clamp(4.5rem,12svh,8rem)] pb-16 md:min-h-[100svh] md:px-16">
              <div className="mx-auto flex w-full max-w-[74rem] flex-col items-start">
                <p className="prelude-story-copy max-w-[46rem] text-left text-pretty text-[clamp(1.75rem,4.1vw,3.55rem)] leading-[1.16] tracking-[-0.02em] text-bone">
                  <RevealWords
                    text="Then I thought, how about I make a curated collection of "
                    group="p3"
                  />
                  <span
                    data-reveal-word="p3"
                    data-scribble=""
                    className="prelude-word scribble-underline font-hand text-[1.26em] leading-none text-amber"
                    style={{ '--ul': reduced ? 1 : 0 } as CSSProperties}
                  >
                    these goldies?
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Continuous 35mm sprocket thread along lower rail (desktop/tablet) */}
          <div className="prelude-sprocket-rail hidden md:block" aria-hidden="true">
            <span className="prelude-sprocket-track" />
            <span data-prelude-progress="" className="prelude-sprocket-fill" />
          </div>
        </div>
      </section>

      {/* 6-strip 35mm cinema-roll curtain raiser (triggered by Archive button) */}
      <div
        ref={curtainRef}
        data-archive-curtain={curtainActive ? 'active' : 'idle'}
        aria-hidden="true"
        className={`archive-curtain ${curtainActive ? 'is-active' : ''}`}
      >
        {CURTAIN_STRIPS.map((idx) => (
          <span key={idx} data-curtain-strip="" className="archive-curtain-strip" />
        ))}
      </div>
    </>
  );
}
