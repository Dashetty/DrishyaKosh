'use client';

import { useEffect, useRef } from 'react';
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
export function TitleCard({
  reelCount = 12,
  categoryCount = 4,
}: {
  reelCount?: number;
  categoryCount?: number;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();

  // Pause background decode whenever the Hero is scrolled out of view.
  useEffect(() => {
    if (reduced) return;
    const root = rootRef.current;
    const video = videoRef.current;
    if (!root || !video) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          void video.play().catch(() => {});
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
  }, [reduced]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    if (reduced) {
      gsap.set(root.querySelectorAll('[data-hero-reveal], [data-hero-media]'), {
        clearProps: 'all',
      });
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const wordmark = root.querySelector<HTMLElement>('[data-hero-wordmark]');
      const stamp = root.querySelector<HTMLElement>('[data-hero-stamp]');
      const sub = root.querySelector<HTMLElement>('[data-hero-sub]');
      const medallion = root.querySelector<HTMLElement>('[data-hero-medallion]');
      const tagline = root.querySelector<HTMLElement>('[data-hero-tagline]');
      const media = root.querySelector<HTMLElement>('[data-hero-media]');
      if (!wordmark || !stamp || !sub || !medallion || !tagline || !media) return;

      // Scrubbed arrival: completes by the time the Hero fills the viewport.
      const compose = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: 'top 85%',
          end: 'top 15%',
          scrub: 0.65,
          invalidateOnRefresh: true,
        },
      });

      compose
        .fromTo(
          wordmark,
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', immediateRender: false },
          0,
        )
        .fromTo(
          stamp,
          { opacity: 0, y: -12, scale: 0.92 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.35,
            ease: 'power2.out',
            immediateRender: false,
          },
          0.18,
        )
        .fromTo(
          sub,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.38, ease: 'power2.out', immediateRender: false },
          0.26,
        )
        .fromTo(
          medallion,
          { opacity: 0, scale: 0.94 },
          { opacity: 1, scale: 1, duration: 0.4, ease: 'power2.out', immediateRender: false },
          0.36,
        )
        .fromTo(
          tagline,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.38, ease: 'power2.out', immediateRender: false },
          0.48,
        );

      // Quiet scale drift on the projection backdrop across the full viewport pass.
      gsap.fromTo(
        media,
        { scale: 1.02 },
        {
          scale: 1.07,
          ease: 'none',
          scrollTrigger: {
            trigger: root,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        },
      );
    }, root);

    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) ScrollTrigger.refresh();
    });

    return () => {
      alive = false;
      ctx.revert();
    };
  }, [reduced]);

  const hidden = reduced ? undefined : { opacity: 0 };
  const reelsLabel = String(reelCount).padStart(2, '0');
  const catsLabel = String(categoryCount).padStart(2, '0');

  return (
    <section
      ref={rootRef}
      data-hero-scrub=""
      data-title-card=""
      aria-label="DrishyaKosh — a personal archive of moving pictures"
      className="cinema-hero relative isolate z-20"
    >
      <div className="cinema-bg" aria-hidden="true">
        {reduced ? (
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
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            className="cinema-media"
          />
        )}
      </div>

      {/* Seamless darkroom veil: #3b0f16 maroon top melt -> vignette -> #180507 oxblood bottom */}
      <div className="cinema-veil" aria-hidden="true" />
      <div className="cinema-top-tooth" aria-hidden="true" />
      <div className="cinema-grain" aria-hidden="true" />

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
          <p className="cinema-meta font-meta">
            {reelsLabel} REELS · {catsLabel} CATEGORIES · SCROLL TO ENTER ↓
          </p>
        </div>
      </div>
    </section>
  );
}
