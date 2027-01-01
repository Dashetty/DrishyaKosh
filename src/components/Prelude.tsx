'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { useLenisInstance } from '@/lib/smooth-scroll';
import { onIntroDone } from '@/lib/introGate';
import { WordsStagger } from '@/components/WordsStagger';
import { ArchiveDownIcon, ScrollRightCueIcon } from '@/components/Icons';

type CurtainPhase = 'idle' | 'closing' | 'opening';
type PanelRevealState = 'hidden' | 'revealed';

/** Hysteresis helper for Panel 2 & Panel 3 word reveals across horizontal scroll progress. */
function resolvePanelReveal(
  current: PanelRevealState,
  progress: number,
  enterThreshold: number,
  resetThreshold: number,
): PanelRevealState {
  if (current === 'hidden' && progress >= enterThreshold) return 'revealed';
  if (current === 'revealed' && progress < resetThreshold) return 'hidden';
  return current;
}

const CURTAIN_STRIPS = [0, 1, 2, 3, 4, 5] as const;

/** Split a string into word spans for unhurried arrival reveals on Panels 2 and 3. */
function RevealWords({
  text,
  group,
  className,
}: {
  text: string;
  group: 'p2-a' | 'p2-gem' | 'p2-b' | 'p3-a' | 'p3-b' | 'p3-end';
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
 * Prelude — Act I maroon landing + slow 35mm film light-leak transition
 * (Option 2) into the 3-panel horizontal panoramic vintage theater.
 *
 * Panel 1 sits on the pure printed maroon ground (#3b0f16). As you scroll
 * horizontally into Panel 2, a warm golden-red 35mm film light-leak blooms
 * slowly across the cut like a reel change in an old projector and melts away
 * to reveal the panoramic vintage theater lobby and Panel 2's word cascade.
 */
export function Prelude() {
  const rootRef = useRef<HTMLElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const [curtainPhase, setCurtainPhase] = useState<CurtainPhase>('idle');
  const curtainPhaseRef = useRef<CurtainPhase>('idle');
  const rafIdRef = useRef<number | null>(null);
  const curtainTlRef = useRef<gsap.core.Timeline | null>(null);
  const reduced = useReducedMotion();
  const lenis = useLenisInstance();

  const setPhase = useCallback((next: CurtainPhase) => {
    curtainPhaseRef.current = next;
    setCurtainPhase(next);
  }, []);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (curtainTlRef.current) {
        curtainTlRef.current.kill();
        curtainTlRef.current = null;
        lenis?.start();
      }
    };
  }, [lenis]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;

    const setThemeColor = (hex: string) => {
      let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'theme-color';
        document.head.appendChild(meta);
      }
      if (meta.content !== hex) meta.content = hex;
    };

    // Match the phone's top browser chrome to the maroon Prelude (#3b0f16) while
    // Prelude occupies the top edge, then melt into oxblood (#180507) for the Archive.
    const themeObserver = new IntersectionObserver(
      ([entry]) => {
        setThemeColor(entry?.isIntersecting ? '#3b0f16' : '#180507');
      },
      { rootMargin: '0px 0px -85% 0px', threshold: 0 },
    );
    themeObserver.observe(root);

    return () => {
      themeObserver.disconnect();
      setThemeColor('#180507');
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const publishStops = () => {
      const travel = reduced ? 0 : Math.max(0, root.offsetHeight - window.innerHeight);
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
    ScrollTrigger.config({ ignoreMobileResize: true });

    // On real phones, when the browser URL bar hides/shows, 100dvh changes height.
    // Re-sync ScrollTrigger once after the height settles so Panel 2 & 3 snap stops
    // always stay dead-center and never push copy into the left edge.
    let lastInnerH = window.innerHeight;
    let resizeRefreshTimer: number | null = null;
    const onViewportHeightChange = () => {
      const nextH = window.innerHeight;
      if (Math.abs(nextH - lastInnerH) < 20) return;
      lastInnerH = nextH;
      if (resizeRefreshTimer !== null) window.clearTimeout(resizeRefreshTimer);
      resizeRefreshTimer = window.setTimeout(() => {
        resizeRefreshTimer = null;
        ScrollTrigger.refresh();
      }, 160);
    };
    window.addEventListener('resize', onViewportHeightChange, { passive: true });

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
      // 4. First sentence -> WordsStagger delay 1.75s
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

      // All viewports (motion enabled): 3-panel horizontal slide + slow wavy organic
      // rug-contour edge sweeping the panoramic theater lobby in from the right.
      const sticky = root.querySelector<HTMLElement>('[data-prelude-sticky]');
      const track = root.querySelector<HTMLElement>('[data-prelude-track]');
      const panoWrap = root.querySelector<HTMLElement>('[data-prelude-pano-wrap]');
      const pano = root.querySelector<HTMLElement>('[data-prelude-pano]');
      const progressBar = root.querySelector<HTMLElement>('[data-prelude-progress]');
      const p2Lead = root.querySelectorAll<HTMLElement>('[data-reveal-word="p2-a"]');
      const p2Gem = root.querySelectorAll<HTMLElement>('[data-reveal-word="p2-gem"]');
      const p2Sub = root.querySelectorAll<HTMLElement>('[data-reveal-word="p2-b"]');
      const p3Lead = root.querySelectorAll<HTMLElement>('[data-reveal-word="p3-a"]');
      const p3Body = root.querySelectorAll<HTMLElement>('[data-reveal-word="p3-b"]');
      const p3End = root.querySelectorAll<HTMLElement>('[data-reveal-word="p3-end"]');
      const scribble = root.querySelector<HTMLElement>('[data-scribble]');
      if (sticky && track) {
        publishStops();

        const resetPanel2 = () => {
          if (p2Lead.length) gsap.set(p2Lead, { opacity: 0.14, y: 10 });
          if (p2Gem.length) gsap.set(p2Gem, { opacity: 0.14, y: 10 });
          if (p2Sub.length) gsap.set(p2Sub, { opacity: 0.12, y: 8 });
        };
        const resetPanel3 = () => {
          if (p3Lead.length) gsap.set(p3Lead, { opacity: 0.14, y: 10 });
          if (p3Body.length) gsap.set(p3Body, { opacity: 0.14, y: 10 });
          if (p3End.length) gsap.set(p3End, { opacity: 0.14, y: 10 });
          if (scribble) gsap.set(scribble, { '--ul': 0 });
        };

        resetPanel2();
        resetPanel3();

        const p2Tl = gsap.timeline({ paused: true });
        if (p2Lead.length) {
          p2Tl.to(
            p2Lead,
            {
              opacity: 1,
              y: 0,
              duration: 0.65,
              stagger: 0.062,
              ease: 'power2.out',
            },
            0.14,
          );
        }
        if (p2Gem.length) {
          p2Tl.to(
            p2Gem,
            {
              opacity: 1,
              y: 0,
              duration: 0.65,
              ease: 'power2.out',
            },
            0.78,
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
            1.45,
          );
        }

        const p3Tl = gsap.timeline({ paused: true });
        if (p3Lead.length) {
          p3Tl.to(
            p3Lead,
            {
              opacity: 1,
              y: 0,
              duration: 0.62,
              stagger: 0.085,
              ease: 'power2.out',
            },
            0.14,
          );
        }
        if (p3Body.length) {
          p3Tl.to(
            p3Body,
            {
              opacity: 1,
              y: 0,
              duration: 0.65,
              stagger: 0.062,
              ease: 'power2.out',
            },
            1.08,
          );
        }
        if (p3End.length) {
          p3Tl.to(
            p3End,
            {
              opacity: 1,
              y: 0,
              duration: 0.65,
              ease: 'power2.out',
            },
            1.72,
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
            2.05,
          );
        }

        let p2State: PanelRevealState = 'hidden';
        let p3State: PanelRevealState = 'hidden';
        const isCompact = window.innerWidth < 768;

        const hTl = gsap.timeline({
          scrollTrigger: {
            trigger: root,
            start: 'top top',
            end: 'bottom bottom',
            scrub: isCompact ? 0.35 : 0.65,
            refreshPriority: 30,
            invalidateOnRefresh: true,
            onRefresh: publishStops,
            onUpdate: (self) => {
              const p = self.progress;

              const nextP2 = resolvePanelReveal(p2State, p, 0.38, 0.16);
              if (nextP2 !== p2State) {
                p2State = nextP2;
                if (nextP2 === 'revealed') {
                  p2Tl.restart(true);
                } else {
                  p2Tl.pause(0);
                  resetPanel2();
                }
              }

              const nextP3 = resolvePanelReveal(p3State, p, 0.84, 0.64);
              if (nextP3 !== p3State) {
                p3State = nextP3;
                if (nextP3 === 'revealed') {
                  p3Tl.restart(true);
                } else {
                  p3Tl.pause(0);
                  resetPanel3();
                }
              }
            },
          },
        });

        // 3 horizontal panels slide smoothly left: Panel 1 (0%) -> Panel 2 (50%) -> Panel 3 (100%)
        hTl.fromTo(
          track,
          { xPercent: 0 },
          { xPercent: -66.6667, ease: 'none', duration: 1 },
          0,
        );

        // Panoramic theater interior sweeps in from right to left behind a
        // wavy organic rug-contour edge (pure GPU transform, zero light-leak).
        if (panoWrap) {
          hTl.fromTo(
            panoWrap,
            { x: 0, xPercent: 72 },
            { x: 0, xPercent: -26, ease: 'none', duration: 0.48 },
            0.02,
          );
        }

        if (pano) {
          hTl
            .fromTo(
              pano,
              { xPercent: -14, scale: 1.03 },
              { xPercent: -20, scale: 1, ease: 'none', duration: 0.48 },
              0.02,
            )
            .to(pano, { xPercent: -42.85, ease: 'none', duration: 0.5 }, 0.5);
        }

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
      }
    }, root);

    return () => {
      window.removeEventListener('resize', onViewportHeightChange);
      if (resizeRefreshTimer !== null) window.clearTimeout(resizeRefreshTimer);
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
      lenis.scrollTo(target, { immediate: true, force: true });
    } else {
      window.scrollTo({ top: target, behavior: 'auto' });
    }
  }, [lenis]);

  const goToArchive = useCallback(() => {
    if (reduced) {
      jumpToArchiveImmediate();
      return;
    }
    if (curtainPhaseRef.current !== 'idle') return;
    const overlay = curtainRef.current;
    const strips = overlay?.querySelectorAll<HTMLElement>('[data-curtain-strip]');
    if (!overlay || !strips?.length) {
      jumpToArchiveImmediate();
      return;
    }

    curtainTlRef.current?.kill();
    gsap.set(strips, { y: 0, yPercent: 102, clearProps: 'transformOrigin' });
    setPhase('closing');
    lenis?.stop();

    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      const tl = gsap.timeline({
        onComplete: () => {
          curtainTlRef.current = null;
          lenis?.start();
          setPhase('idle');
        },
      });
      curtainTlRef.current = tl;

      // Phase 1: Raise the 6 cinema-roll strips from the bottom over the Prelude until 100% covered.
      tl.to(strips, {
        y: 0,
        yPercent: 0,
        duration: 0.48,
        stagger: 0.04,
        ease: 'power3.inOut',
      })
        // Midpoint: Screen is fully covered — jump to the Archive and let ScrollTrigger settle.
        .add(() => {
          setPhase('opening');
          jumpToArchiveImmediate();
          ScrollTrigger.update();
        }, '+=0.06')
        // Phase 2: Pull the strips upward from the bottom edge, revealing the Archive bottom-to-top.
        .to(
          strips,
          {
            y: 0,
            yPercent: -102,
            duration: 0.56,
            stagger: 0.04,
            ease: 'power3.inOut',
          },
          '+=0.12',
        );
    });
  }, [reduced, jumpToArchiveImmediate, lenis, setPhase]);

  const curtainActive = curtainPhase !== 'idle';
  const fade = reduced ? undefined : 0;

  return (
    <>
      <section
        ref={rootRef}
        id="prelude"
        aria-label="Introduction"
        className="prelude relative isolate z-10 bg-landing"
      >
        {/* Gentle CSS proximity snap anchors for Panel 1 / 2 / 3 on mobile touch scroll */}
        <span aria-hidden="true" className="prelude-snap-stop prelude-snap-stop--0" />
        <span aria-hidden="true" className="prelude-snap-stop prelude-snap-stop--1" />
        <span aria-hidden="true" className="prelude-snap-stop prelude-snap-stop--2" />

        <div
          data-prelude-sticky=""
          className="prelude-sticky relative flex flex-col bg-landing"
        >
          {/* Organic wavy rug-contour clip path for the incoming theater lobby */}
          <svg
            aria-hidden="true"
            width="0"
            height="0"
            className="pointer-events-none absolute"
          >
            <defs>
              <clipPath id="prelude-rug-clip" clipPathUnits="objectBoundingBox">
                <path d="M 0.14 0 C 0.03 0.08, 0.01 0.18, 0.13 0.26 C 0.23 0.33, 0.20 0.42, 0.06 0.51 C -0.01 0.58, 0.05 0.68, 0.19 0.74 C 0.25 0.79, 0.22 0.88, 0.13 0.95 C 0.09 0.98, 0.11 1, 0.16 1 L 1 1 L 1 0 Z" />
              </clipPath>
            </defs>
          </svg>

          {/* Panoramic vintage theater interior clipped to the wavy rug contour */}
          <div className="prelude-pano-shadow" aria-hidden="true">
            <div data-prelude-pano-wrap="" className="prelude-pano-wrap">
              <div data-prelude-pano="" className="prelude-pano-stage">
                {/* eslint-disable-next-line @next/next/no-img-element
                    -- full-bleed panoramic background plate paired with CSS parallax */}
                <img
                  src="/prelude/theater-panorama.webp"
                  srcSet="/prelude/theater-panorama-640.webp 640w, /prelude/theater-panorama.webp 1344w"
                  sizes="(min-width: 768px) 100vw, 640px"
                  alt=""
                  width={1344}
                  height={756}
                  loading="eager"
                  decoding="async"
                  fetchPriority="low"
                  className="prelude-pano-img"
                />
                <span className="prelude-lamp-glow prelude-lamp-sconce-l" />
                <span className="prelude-lamp-glow prelude-lamp-sconce-r" />
                <span className="prelude-lamp-glow prelude-lamp-counter" />
                <span className="prelude-beam-shimmer" />
              </div>
              <div className="prelude-pano-veil" />
            </div>
          </div>

          <div className="prelude-tooth" aria-hidden="true" />

          <div data-prelude-track="" className="prelude-h-track relative z-10">
            {/* ── Panel 1: Curator Prelude (pure printed maroon #3b0f16) ──── */}
            <div className="prelude-panel flex min-h-[100dvh] flex-col px-5 pt-[calc(var(--nav-top)+env(safe-area-inset-top,0px))] pb-10 sm:px-6 md:px-10 md:pb-12">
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
                <div className="group/archive relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-full mr-4 hidden translate-x-2 items-center gap-2 whitespace-nowrap font-hand hand-mark text-[1.28rem] leading-none text-hand-mark opacity-0 transition-[opacity,transform] duration-300 ease-[var(--ease-out)] group-hover/archive:translate-x-0 group-hover/archive:opacity-100 group-focus-within/archive:translate-x-0 group-focus-within/archive:opacity-100 motion-reduce:translate-x-0 md:inline-flex"
                  >
                    <span className="-rotate-2">Skip straight to the list</span>
                    <svg
                      viewBox="0 0 36 16"
                      fill="none"
                      className="h-4 w-9 shrink-0 text-hand-mark/85"
                    >
                      <path
                        d="M2 10.5C11 12 22 9.5 32.5 6.5M26.5 3.5L33 6.5L28 11.5"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <button
                    type="button"
                    onClick={goToArchive}
                    aria-label="Archive — skip straight to the list"
                    data-prelude-in=""
                    data-prelude-chrome=""
                    className="group inline-flex h-11 items-center gap-2 rounded-full bg-bone ps-3.5 pe-1.5 font-display text-[0.64rem] leading-none font-medium tracking-[0.16em] text-ink uppercase transition-[background-color,scale] duration-[180ms] ease-[var(--ease-out)] hover:bg-amber active:scale-[0.97] motion-reduce:active:scale-100 md:h-12 md:gap-4 md:ps-6 md:pe-1.5 md:text-[0.82rem] md:tracking-[0.22em]"
                    style={{ opacity: fade }}
                  >
                    Archive
                    <span className="grid size-8 place-items-center rounded-full bg-ink text-bone transition-colors duration-200 group-hover:text-amber md:size-9">
                      <ArchiveDownIcon className="size-4" />
                    </span>
                  </button>
                </div>
              </header>

              <div className="prelude-p1-body flex flex-1 items-center justify-center py-[clamp(1rem,3svh,2.5rem)]">
                <div className="prelude-p1-grid grid w-full max-w-[74rem] grid-cols-1 items-center gap-7 text-center sm:gap-8 lg:grid-cols-[1fr_auto_1fr] lg:gap-8 lg:text-left">
                  <p className="prelude-p1-name order-2 text-bone lg:order-1 lg:justify-self-end lg:text-right">
                    <WordsStagger
                      delay={1.15}
                      className="block font-hand hand-mark text-hand-mark text-[clamp(1.25rem,4.6vw,2rem)] lg:-me-[0.14em]"
                    >
                      i am
                    </WordsStagger>
                    <WordsStagger
                      delay={1.3}
                      stagger={0.12}
                      speed={0.58}
                      className="mt-2 block text-balance font-hand text-[clamp(2rem,7.8vw,3.4rem)] leading-[1.06] lg:mt-2 lg:-me-[0.12em]"
                    >
                      Hardeep
                      <br />
                      Dilip Shetty
                    </WordsStagger>
                  </p>

                  <figure className="prelude-p1-figure relative mx-auto order-1 lg:order-2">
                    <p className="prelude-p1-greeting relative z-10 mb-2.5 flex items-start justify-center gap-2 md:mb-4">
                      <span className="sr-only">Hello there</span>
                      <span
                        aria-hidden
                        data-prelude-in=""
                        data-prelude-greeting=""
                        className="-rotate-6 font-hand hand-mark text-hand-mark text-[clamp(1.25rem,4.6vw,2rem)]"
                        style={{ opacity: fade }}
                      >
                        Hello
                      </span>
                      <span
                        aria-hidden
                        data-prelude-in=""
                        data-prelude-greeting=""
                        className="-rotate-2 font-hand hand-mark text-hand-mark text-[clamp(1.25rem,4.6vw,2rem)]"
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
                      <div className="prelude-p1-frame relative w-[min(16.25rem,62vw,37svh)] sm:w-[min(18.5rem,50vw,38svh)] lg:w-[21rem]">
                        <div className="relative overflow-hidden rounded-[1.9rem] shadow-paper">
                          <picture>
                            <source
                              type="image/avif"
                              srcSet="/curator-portrait-360.avif 360w, /curator-portrait-672.avif 672w, /curator-portrait@2x.avif 1400w"
                              sizes="(min-width: 768px) 336px, 66vw"
                            />
                            <source
                              type="image/webp"
                              srcSet="/curator-portrait-360.webp 360w, /curator-portrait-672.webp 672w, /curator-portrait@2x.webp 1400w"
                              sizes="(min-width: 768px) 336px, 66vw"
                            />
                            <img
                              src="/curator-portrait@2x.webp"
                              srcSet="/curator-portrait-360.webp 360w, /curator-portrait-672.webp 672w, /curator-portrait@2x.webp 1400w"
                              sizes="(min-width: 768px) 336px, 66vw"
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
                            srcSet="/portrait-frame-360.webp 360w, /portrait-frame@3x.webp 1008w"
                            sizes="(min-width: 768px) 336px, 66vw"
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

                  <p className="order-3 mx-auto max-w-[26ch] text-pretty text-[clamp(1rem,4vw,1.28rem)] leading-[1.58] text-bone lg:order-3 lg:mx-0 lg:max-w-[26rem] lg:leading-[1.6]">
                    <WordsStagger delay={1.75} stagger={0.055}>
                      I spend an unreasonable amount of time watching YouTube
                    </WordsStagger>
                  </p>
                </div>
              </div>

              <div
                data-prelude-in=""
                data-prelude-scroll-cue=""
                className="flex items-center justify-center gap-2.5 text-center"
                style={{ opacity: fade }}
              >
                <span aria-hidden="true" className="prelude-cue-line prelude-cue-pulse md:hidden" />
                <span className="font-meta text-xs tracking-[0.26em] text-bone-dim uppercase">
                  Scroll
                </span>
                <span aria-hidden="true" className="prelude-cue-line prelude-cue-pulse md:hidden" />
                <ScrollRightCueIcon className="hidden h-3.5 w-7 text-amber/85 md:inline-block" />
              </div>
            </div>

            {/* ── Panel 2: Asymmetric copy framed over the theater lobby wall ── */}
            <div className="prelude-story-panel flex min-h-[100dvh] flex-col justify-center px-7 pt-[calc(max(1.5rem,env(safe-area-inset-top,0px))+2rem)] pb-[calc(max(3rem,env(safe-area-inset-bottom,0px))+2rem)] sm:px-10 md:justify-start md:px-16 md:pt-[clamp(4.5rem,11svh,7.5rem)] md:pb-16">
              <div className="mx-auto flex w-full max-w-[74rem] flex-col gap-6 md:gap-12">
                <p className="prelude-story-copy max-w-[16ch] text-left text-balance text-[clamp(1.95rem,7.8vw,3.55rem)] leading-[1.14] tracking-[-0.02em] text-bone md:max-w-[44rem] md:text-pretty md:leading-[1.14]">
                  <RevealWords text="which often lands me on a lot of " group="p2-a" />
                  <span
                    data-reveal-word="p2-gem"
                    className="prelude-word font-hand text-[1.24em] leading-none text-amber"
                  >
                    gems.
                  </span>
                </p>

                <p className="prelude-story-copy max-w-[30ch] self-start text-left text-pretty text-[clamp(1.05rem,4.1vw,1.38rem)] leading-[1.58] text-bone/85 md:max-w-[27rem] md:self-end md:text-right md:text-bone-dim md:leading-[1.6]">
                  <RevealWords
                    text="I usually just send the links to my friends and get done with it."
                    group="p2-b"
                  />
                </p>
              </div>
            </div>

            {/* ── Panel 3: Asymmetric copy framed cleanly left of the projector booth ── */}
            <div className="prelude-story-panel flex min-h-[100dvh] flex-col justify-center px-7 pt-[calc(max(1.5rem,env(safe-area-inset-top,0px))+2rem)] pb-[calc(max(3rem,env(safe-area-inset-bottom,0px))+2rem)] sm:px-10 md:justify-start md:px-16 md:pt-[clamp(4.5rem,12svh,8rem)] md:pb-16">
              <div className="mx-auto flex w-full max-w-[74rem] flex-col items-start">
                <p className="prelude-story-copy max-w-[16ch] text-left text-balance text-[clamp(1.95rem,7.8vw,3.55rem)] leading-[1.14] tracking-[-0.02em] text-bone md:max-w-[46rem] md:text-pretty md:leading-[1.16]">
                  <RevealWords text="Then I thought, " group="p3-a" />
                  <br />
                  <RevealWords
                    text="how about I make a curated collection of "
                    group="p3-b"
                  />
                  <span
                    data-reveal-word="p3-end"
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

          {/* Continuous 35mm sprocket thread along lower rail */}
          <div className="prelude-sprocket-rail" aria-hidden="true">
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
