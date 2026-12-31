'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useReducedMotion } from '@/lib/useReducedMotion';

/**
 * TitleCard — Act II movie title card (ADR-0023).
 *
 * Full-viewport darkroom projection stage bridging the maroon Prelude
 * (#3b0f16) seamlessly into the deep oxblood Archive (#180507). Behind a
 * locked Crisp Alabaster Unbounded lockup, a muted 24-frame frozen still-cut
 * film montage loops inside a seamless top-and-bottom gradient dissolve.
 *
 * Performance & accessibility:
 * - IntersectionObserver pauses the video whenever the Hero is offscreen.
 * - Under prefers-reduced-motion: reduce, the rapid-cut video never mounts;
 *   a single static darkroom poster still renders with all typography settled.
 * - Server markup paints the resting pre-reveal opacity so nothing flashes
 *   before the visitor scrolls past "WELCOME TO".
 */
export function TitleCard() {
  const rootRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();
  const [videoBlocked, setVideoBlocked] = useState(false);

  // Pause background decode whenever the Hero is scrolled out of view.
  // If iOS Low Power Mode blocks autoplay (NotAllowedError), swap cleanly to the
  // static darkroom poster so Safari never stamps a native play icon over it.
  useEffect(() => {
    if (reduced || videoBlocked) return;
    const root = rootRef.current;
    const video = videoRef.current;
    if (!root || !video) return;

    const tryPlay = () => {
      void video.play().catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          setVideoBlocked(true);
        }
      });
    };

    if (typeof IntersectionObserver === 'undefined') {
      tryPlay();
      return () => {
        video.pause();
      };
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          tryPlay();
        } else {
          video.pause();
        }
      },
      { rootMargin: '120px 0px' },
    );
    observer.observe(root);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [reduced, videoBlocked]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const publishHeroSettled = () => {
      const top = root.getBoundingClientRect().top + window.scrollY;
      const travel = reduced ? 0 : Math.max(0, root.offsetHeight - window.innerHeight);
      root.dataset.heroSettled = String(Math.round(top + travel));
    };

    if (reduced) {
      publishHeroSettled();
      gsap.set(root.querySelectorAll('[data-hero-reveal], [data-hero-media], [data-portal-clip]'), {
        clearProps: 'all',
      });
      window.addEventListener('resize', publishHeroSettled, { passive: true });
      return () => {
        window.removeEventListener('resize', publishHeroSettled);
      };
    }

    let ctx: gsap.Context | null = null;
    // Yield below-the-fold TitleCard ScrollTrigger setup off the initial hydration commit.
    const timer = window.setTimeout(() => {
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.config({ ignoreMobileResize: true });

      ctx = gsap.context(() => {
      const wordmark = root.querySelector<HTMLElement>('[data-hero-wordmark]');
      const stamp = root.querySelector<HTMLElement>('[data-hero-stamp]');
      const sub = root.querySelector<HTMLElement>('[data-hero-sub]');
      const medallion = root.querySelector<HTMLElement>('[data-hero-medallion]');
      const tagline = root.querySelector<HTMLElement>('[data-hero-tagline]');
      const media = root.querySelector<HTMLElement>('[data-hero-media]');
      const clip = root.querySelector<HTMLElement>('[data-portal-clip]');
      const leftWord = root.querySelector<HTMLElement>('[data-portal-left]');
      const rightWord = root.querySelector<HTMLElement>('[data-portal-right]');
      const iris = root.querySelector<HTMLElement>('[data-portal-iris]');
      const crestMark = root.querySelector<HTMLElement>('[data-portal-mark]');
      const burn = root.querySelector<HTMLElement>('[data-portal-burn]');
      const portalRules = root.querySelectorAll<HTMLElement>('[data-portal-rule]');
      const portalOverlay = root.querySelector<HTMLElement>('[data-portal-overlay]');
      if (!wordmark || !stamp || !sub || !medallion || !tagline || !media || !clip) return;

      publishHeroSettled();

      // Scrubbed opening portal (Option A): WELCOME [closed DrishyaKosh crest] TO
      // holds closed at rest, then expands the circular projector iris to reveal
      // the looping film montage and Movie Title Card lockup.
      const compose = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: 'top top',
          end: 'bottom bottom',
          scrub: window.innerWidth < 768 ? 0.35 : 0.55,
          refreshPriority: 20,
          invalidateOnRefresh: true,
          onRefresh: publishHeroSettled,
        },
      });

      if (leftWord) {
        compose.fromTo(
          leftWord,
          { xPercent: 0, opacity: 1 },
          { xPercent: -125, opacity: 0, duration: 0.4, ease: 'power2.in' },
          0.1,
        );
      }

      if (rightWord) {
        compose.fromTo(
          rightWord,
          { xPercent: 0, opacity: 1 },
          { xPercent: 125, opacity: 0, duration: 0.4, ease: 'power2.in' },
          0.1,
        );
      }

      if (portalRules.length) {
        compose.fromTo(
          portalRules,
          { opacity: 1 },
          { opacity: 0, duration: 0.26, ease: 'power2.in' },
          0.1,
        );
      }

      if (crestMark) {
        compose.fromTo(
          crestMark,
          { scale: 1, opacity: 1 },
          { scale: 1.35, opacity: 0, duration: 0.15, ease: 'power2.in' },
          0.1,
        );
      }

      compose.fromTo(
        clip,
        { clipPath: 'circle(0vmax at 50% 50%)' },
        { clipPath: 'circle(84vmax at 50% 50%)', duration: 0.48, ease: 'power2.inOut' },
        0.12,
      );

      if (iris) {
        compose.fromTo(
          iris,
          { scale: 1, opacity: 1 },
          { scale: 11, opacity: 0, duration: 0.48, ease: 'power2.inOut' },
          0.12,
        );
      }

      if (burn) {
        compose
          .fromTo(burn, { opacity: 0 }, { opacity: 0.88, duration: 0.14, ease: 'power2.out' }, 0.16)
          .to(burn, { opacity: 0, duration: 0.24, ease: 'power2.in' }, 0.32);
      }

      if (portalOverlay) {
        compose.to(portalOverlay, { autoAlpha: 0, duration: 0.06, ease: 'none' }, 0.54);
      }

      compose
        .fromTo(
          wordmark,
          { opacity: 0, y: 26, scale: 0.96 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.26,
            ease: 'power2.out',
            immediateRender: false,
          },
          0.46,
        )
        .fromTo(
          stamp,
          { opacity: 0, y: -12, scale: 0.92 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.22,
            ease: 'power2.out',
            immediateRender: false,
          },
          0.54,
        )
        .fromTo(
          sub,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out', immediateRender: false },
          0.6,
        )
        .fromTo(
          medallion,
          { opacity: 0, scale: 0.94 },
          { opacity: 1, scale: 1, duration: 0.22, ease: 'power2.out', immediateRender: false },
          0.66,
        )
        .fromTo(
          tagline,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.18, ease: 'power2.out', immediateRender: false },
          0.72,
        )
        // Quiet hold beat at the end so the settled Title Card rests clean.
        .to({}, { duration: 0.1 }, 0.9);

      // Quiet scale drift on the projection backdrop across the full pass.
      gsap.fromTo(
        media,
        { scale: 1.02 },
        {
          scale: 1.08,
          ease: 'none',
          scrollTrigger: {
            trigger: root,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.6,
            refreshPriority: 20,
            invalidateOnRefresh: true,
          },
        },
      );
      }, root);
    }, 0);

    return () => {
      window.clearTimeout(timer);
      ctx?.revert();
    };
  }, [reduced]);

  const hidden = reduced ? undefined : { opacity: 0 };

  return (
      <section
        ref={rootRef}
        data-hero-scrub=""
        data-title-card=""
        aria-label="DrishyaKosh — a personal archive of moving pictures"
        className="cinema-hero relative isolate z-20"
      >
        {/* Gentle CSS proximity snap anchors for closed iris & settled Title Card on mobile */}
        <span aria-hidden="true" className="cinema-snap-stop cinema-snap-stop--start" />
        <span aria-hidden="true" className="cinema-snap-stop cinema-snap-stop--end" />

        <div className="cinema-hero-stage">
        <div className="cinema-portal-ground" aria-hidden="true" />

        <div className="cinema-aperture-clip" data-portal-clip="">
          <div className="cinema-bg" aria-hidden="true">
            {reduced || videoBlocked ? (
              /* eslint-disable-next-line @next/next/no-img-element
                 -- full-bleed static fallback poster for reduced motion */
              <img
                data-hero-media=""
                src="/hero/title-reel-poster.webp"
                alt=""
                width={1280}
                height={720}
                loading="eager"
                decoding="async"
                className="cinema-media"
              />
            ) : (
              <video
                ref={videoRef}
                data-hero-media=""
                src="/hero/title-reel.mp4"
                poster="/hero/title-reel-poster.webp"
                muted
                loop
                playsInline
                preload="none"
                className="cinema-media"
              />
            )}
          </div>

          {/* Seamless darkroom veil: #3b0f16 maroon top melt -> vignette -> #180507 oxblood bottom */}
          <div className="cinema-veil" aria-hidden="true" />
          <div className="cinema-top-tooth" aria-hidden="true" />
          <div className="cinema-grain" aria-hidden="true" />
        </div>

        {!reduced && (
          <div className="cinema-portal" data-portal-overlay="" aria-hidden="true">
            <div className="cinema-portal-rule cinema-portal-rule-top font-meta" data-portal-rule="">
              <span>DRISHYAKOSH</span>
              <span>35MM · PERSONAL ARCHIVE</span>
            </div>

            <div className="cinema-portal-row">
              <span
                className="cinema-portal-word cinema-portal-left font-display"
                data-portal-left=""
              >
                WELCOME
              </span>
              <span className="cinema-portal-iris" data-portal-iris="">
                <span className="cinema-portal-crest-plate" />
                <span className="cinema-portal-mark" data-portal-mark="" />
                <span className="cinema-portal-iris-ring" />
                <span className="cinema-portal-iris-burn" data-portal-burn="" />
              </span>
              <span
                className="cinema-portal-word cinema-portal-right font-display"
                data-portal-right=""
              >
                TO
              </span>
            </div>

            <div
              className="cinema-portal-rule cinema-portal-rule-bottom font-meta"
              data-portal-rule=""
            >
              <span>SCROLL TO OPEN IRIS</span>
              <span>MMXXVI</span>
            </div>
          </div>
        )}

        <div className="cinema-lockup">
          <div className="cinema-wordmark-wrap">
            <h1
              data-hero-reveal=""
              data-hero-wordmark=""
              className="cinema-wordmark font-display"
              style={hidden}
            >
              DRISHYAKOSH
            </h1>
            <div
              data-hero-reveal=""
              data-hero-stamp=""
              className="cinema-stamp"
              style={hidden}
              aria-hidden="true"
            >
              <span className="cinema-stamp-hi" lang="hi">
                दृश्यकोश
              </span>
              <span className="cinema-stamp-sub font-meta">ARCHIVE · MMXXVI</span>
            </div>
          </div>

          <p data-hero-reveal="" data-hero-sub="" className="cinema-sub font-meta" style={hidden}>
            A personal vault of handpicked films, talks, and music videos saved from the algorithm
          </p>

          <div
            data-hero-reveal=""
            data-hero-medallion=""
            className="cinema-medallion"
            style={hidden}
            aria-hidden="true"
          >
            <span className="cinema-year font-display">20</span>
            <span className="cinema-ring">
              <span className="cinema-mark" />
            </span>
            <span className="cinema-year font-display">26</span>
          </div>

          <div
            data-hero-reveal=""
            data-hero-tagline=""
            className="cinema-tagline-block"
            style={hidden}
          >
            <p className="cinema-tagline font-display">
              IF IT&rsquo;S ON HERE. IT&rsquo;S WORTH THE WATCH
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
