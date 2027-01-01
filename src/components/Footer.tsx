'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLenisInstance } from '@/lib/smooth-scroll';
import { ExternalLaunchIcon, RewindTopIcon, SurpriseTicketIcon } from '@/components/Icons';
import { useReducedMotion } from '@/lib/useReducedMotion';

// Module scope: evaluated once per runtime (server render + client hydration
// both re-evaluate the module fresh, then never again) — so the two agree
// except across an in-flight New Year's minute.
const YEAR = new Date().getFullYear();

type MarqueeTrack = {
  text: string;
  tileClass: string;
  jitter: number;
};

const MARQUEE_TRACKS: readonly MarqueeTrack[] = [
  { text: 'NOW SHOWING', tileClass: 'mq-tile-crimson font-meta', jitter: 1.0 },
  { text: 'COME BACK FOR', tileClass: 'mq-tile-black font-display', jitter: 2.0 },
  { text: 'THE NEXT SHOW', tileClass: 'mq-tile-black font-display', jitter: 2.0 },
  { text: '', tileClass: '', jitter: 0 },
];

/** Deterministic hash in [0, 1) so SSR and hydration place tiles identically. */
function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function openSurpriseTicket() {
  window.dispatchEvent(new CustomEvent('dk:surprise-ticket'));
}

/**
 * Footer — Act IV photorealistic 3-layer cinema marquee closing the Archive.
 *
 * Layer 1: Watermark-free backlit blank marquee plate with soft darkroom edge
 *          feathering and subtle warm tungsten bulb breathing.
 * Layer 2: Option B brass crest holding the site emblem + live HTML plastic
 *          tiles aligned directly onto the photographed acrylic rails.
 * Layer 3: Under-canopy downlight glow, Surprise Ticket / Rewind / GitHub
 *          controls, and the quiet curator colophon.
 */
export function Footer() {
  const ref = useRef<HTMLElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const lenis = useLenisInstance();
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      el.dataset.footerVisible = '1';
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        el.dataset.footerVisible = entry?.isIntersecting ? '1' : '0';
      },
      { rootMargin: '120px 0px' },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    const inner = innerRef.current;
    if (!el || !inner) return;
    if (reduced) {
      const items = el.querySelectorAll('.mq-info-item');
      gsap.set([inner, ...Array.from(items)], { clearProps: 'all' });
      return;
    }

    let ctx: gsap.Context | null = null;
    // Defer below-the-fold Footer ScrollTrigger setup off the initial hydration frame.
    const timer = window.setTimeout(() => {
      gsap.registerPlugin(ScrollTrigger);
      ctx = gsap.context(() => {
        const mm = gsap.matchMedia();
        mm.add('(min-width: 768px)', () => {
          gsap.fromTo(
            inner,
            { y: () => -(el.offsetHeight * 0.78) },
            {
              y: 0,
              ease: 'none',
              scrollTrigger: {
                trigger: el,
                start: 'top bottom',
                end: 'bottom bottom',
                scrub: true,
                refreshPriority: 0,
                invalidateOnRefresh: true,
              },
            },
          );
        });

        const items = el.querySelectorAll('.mq-info-item');
        gsap.fromTo(
          items,
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            stagger: 0.055,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 85%',
              refreshPriority: 0,
              once: true,
            },
          },
        );
      }, el);
    }, 150);

    return () => {
      window.clearTimeout(timer);
      ctx?.revert();
    };
  }, [reduced]);

  const rewindToTop = () => {
    if (lenis) {
      lenis.scrollTo(0, { duration: 1.25 });
    } else {
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    }
  };

  return (
    <footer
      ref={ref}
      data-footer-visible="0"
      className="footer-stock mq-footer relative overflow-hidden"
    >
      <div ref={innerRef} className="mq-curtain-inner">
        {/* Full-scene 16:9 vintage theater street photograph with live marquee overlays */}
        <div className="mq-scene-crop">
          <div
            className="mq-scene-frame"
            role="region"
            aria-label="Now showing: Come back for the next show — DrishyaKosh"
          >
          <div className="mq-layer-plate" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element
                -- decorative architectural night theater scene scaled by container */}
            <img
              src="/footer/theater-scene.webp"
              alt=""
              width={1920}
              height={1080}
              loading="eager"
              decoding="async"
              draggable={false}
              className="mq-scene-plate"
            />
            <div className="mq-bulb-breath" />
            <div className="mq-bulb-wave mq-bulb-wave--top" />
            <div className="mq-bulb-wave mq-bulb-wave--bottom" />
          </div>

          {/* Live brass crest + marquee plastic tiles aligned to the photographed 4 bays */}
          <div className="mq-layer-type">
            <div className="mq-crest" aria-hidden="true">
              <span className="mq-crest-wing font-meta">EST</span>
              <div className="mq-medallion">
                <span className="mq-mark" />
              </div>
              <span className="mq-crest-wing font-meta">2026</span>
            </div>

            <div className="mq-board-overlay" aria-hidden="true">
              <div className="mq-left-bays">
                <div className="mq-fluorescent-fault" />
                {MARQUEE_TRACKS.map((track, rowIdx) => (
                  <div
                    key={`track-${rowIdx}`}
                    className={
                      rowIdx === 1 || rowIdx === 2 ? 'mq-track mq-track--fault' : 'mq-track'
                    }
                  >
                    {track.text
                      ? track.text.split(' ').map((word, wordIdx) => (
                          <span key={`${rowIdx}-${wordIdx}`} className="mq-word">
                            {Array.from(word).map((ch, charIdx) => {
                              const deg =
                                (seededUnit(rowIdx * 41 + wordIdx * 17 + charIdx) - 0.5) *
                                track.jitter;
                              const dy =
                                (seededUnit(rowIdx * 23 + wordIdx * 7 + charIdx * 3) - 0.5) *
                                (track.jitter > 1.5 ? 2 : 1);
                              return (
                                <span
                                  key={`${rowIdx}-${wordIdx}-${charIdx}`}
                                  className={`mq-tile ${track.tileClass}`}
                                  style={
                                    {
                                      transform: `translateY(${dy.toFixed(1)}px) rotate(${deg.toFixed(2)}deg)`,
                                    } as CSSProperties
                                  }
                                >
                                  {ch}
                                </span>
                              );
                            })}
                          </span>
                        ))
                      : null}
                  </div>
                ))}
              </div>

              <div className="mq-right-bay">
                <span className="mq-sig font-hand">DrishyaKosh</span>
                <span className="mq-sig-deva" lang="hi">
                  दृश्यकोश
                </span>
              </div>
            </div>
          </div>
        </div>
        </div>

        {/* Bottom road darkness wash + 4-column editorial info band */}
        <div className="mq-road-scrim" aria-hidden="true" />
        <div className="mq-info-band">
          <div className="mq-info-main">
            <div className="mq-info-brand">
              <div className="mq-info-item mq-brand-lockup">
                <span className="mq-brand-name font-display">DRISHYAKOSH</span>
                <span className="mq-brand-deva" lang="hi">
                  दृश्यकोश
                </span>
              </div>
              <p className="mq-info-item mq-brand-tagline font-body">
                Handpicked, not algorithmic
              </p>
            </div>

            <div className="mq-info-nav">
              <div className="mq-info-col">
                <button
                  type="button"
                  onClick={openSurpriseTicket}
                  className="mq-info-item mq-info-link group inline-flex items-center gap-2 font-body"
                >
                  <SurpriseTicketIcon className="size-4 shrink-0 text-amber/85" />
                  <span>Surprise Ticket</span>
                </button>
                <button
                  type="button"
                  onClick={rewindToTop}
                  className="mq-info-item mq-info-link group inline-flex items-center gap-2 font-body"
                >
                  <RewindTopIcon className="size-4 shrink-0 text-amber/85" />
                  <span>Rewind to Top</span>
                </button>
              </div>

              <div className="mq-info-col">
                <a
                  href="https://github.com/Dashetty"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Hardeep Dilip Shetty on GitHub, opens in a new tab"
                  className="mq-info-item mq-info-link group inline-flex items-center gap-1.5 font-body"
                >
                  <span>GitHub</span>
                  <ExternalLaunchIcon className="size-3.5 shrink-0" />
                </a>
              </div>
            </div>
          </div>

          <div className="mq-info-meta">
            <p className="mq-info-item mq-colophon font-body">Curated by Hardeep Dilip Shetty</p>
            <p className="mq-info-item mq-colophon font-body">A personal archive · {YEAR}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
