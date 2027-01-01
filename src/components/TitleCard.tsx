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
      root.dataset.heroSettled = String(Math.round(top));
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
      const iris = root.querySelector<HTMLElement>('[data-portal-iris]');
      const burn = root.querySelector<HTMLElement>('[data-portal-burn]');
      const portalOverlay = root.querySelector<HTMLElement>('[data-portal-overlay]');
      if (!wordmark || !stamp || !sub || !medallion || !tagline || !media || !clip) return;

      publishHeroSettled();

      // Auto-playing circular projector iris transition directly into the Title Card.
      // Once triggered on section enter, it opens completely to 100% and never stops halfway.
      const resetClosed = () => {
        gsap.set(clip, { clipPath: 'circle(0vmax at 50% 50%)' });
        if (portalOverlay) gsap.set(portalOverlay, { autoAlpha: 1 });
        if (iris) gsap.set(iris, { scale: 0.72, opacity: 0.92 });
        if (burn) gsap.set(burn, { opacity: 0 });
        gsap.set(wordmark, { opacity: 0, y: 24, scale: 0.96 });
        gsap.set(stamp, { opacity: 0, y: -12, scale: 0.92 });
        gsap.set(sub, { opacity: 0, y: 12 });
        gsap.set(medallion, { opacity: 0, scale: 0.94 });
        gsap.set(tagline, { opacity: 0, y: 10 });
      };

      resetClosed();

      const openTl = gsap.timeline({
        paused: true,
        onComplete: () => {
          gsap.set(clip, { clipPath: 'none' });
        },
      });

      openTl.fromTo(
        clip,
        { clipPath: 'circle(0vmax at 50% 50%)' },
        { clipPath: 'circle(100vmax at 50% 50%)', duration: 0.72, ease: 'power3.inOut' },
        0,
      );

      if (iris) {
        openTl.fromTo(
          iris,
          { scale: 0.72, opacity: 0.92 },
          { scale: 12, opacity: 0, duration: 0.72, ease: 'power3.inOut' },
          0,
        );
      }

      if (burn) {
        openTl
          .fromTo(burn, { opacity: 0 }, { opacity: 0.88, duration: 0.16, ease: 'power2.out' }, 0.06)
          .to(burn, { opacity: 0, duration: 0.28, ease: 'power2.out' }, 0.24);
      }

      if (portalOverlay) {
        openTl.to(portalOverlay, { autoAlpha: 0, duration: 0.12, ease: 'none' }, 0.62);
      }

      openTl
        .fromTo(
          wordmark,
          { opacity: 0, y: 24, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: 'power3.out' },
          0.32,
        )
        .fromTo(
          stamp,
          { opacity: 0, y: -12, scale: 0.92 },
          { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: 'power3.out' },
          0.42,
        )
        .fromTo(
          sub,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.34, ease: 'power2.out' },
          0.48,
        )
        .fromTo(
          medallion,
          { opacity: 0, scale: 0.94 },
          { opacity: 1, scale: 1, duration: 0.34, ease: 'power2.out' },
          0.56,
        )
        .fromTo(
          tagline,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out' },
          0.64,
        );

      const trigger = ScrollTrigger.create({
        trigger: root,
        start: 'top 62%',
        end: 'bottom top',
        refreshPriority: 20,
        invalidateOnRefresh: true,
        onRefresh: (self) => {
          publishHeroSettled();
          if (self.isActive || self.progress > 0) {
            openTl.play();
          }
        },
        onEnter: () => {
          openTl.play();
        },
        onEnterBack: () => {
          openTl.play();
        },
        onLeaveBack: () => {
          openTl.pause(0);
          resetClosed();
        },
      });

      if (trigger.isActive || trigger.progress > 0) {
        openTl.play();
      }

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
          <div className="cinema-iris-overlay" data-portal-overlay="" aria-hidden="true">
            <span className="cinema-portal-iris" data-portal-iris="">
              <span className="cinema-portal-iris-ring" />
              <span className="cinema-portal-iris-burn" data-portal-burn="" />
            </span>
          </div>
        )}

        <div className="cinema-lockup">
          <div className="cinema-title-group">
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
                <span className="cinema-stamp-label font-display">Curated</span>
                <span className="cinema-stamp-sub font-meta">ARCHIVE · MMXXVI</span>
              </div>
            </div>

            <p data-hero-reveal="" data-hero-sub="" className="cinema-sub font-meta" style={hidden}>
              A personal vault of handpicked films, talks, and music videos saved from the algorithm
            </p>
          </div>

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
              IF IT&rsquo;S ON HERE, IT&rsquo;S WORTH THE WATCH
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
