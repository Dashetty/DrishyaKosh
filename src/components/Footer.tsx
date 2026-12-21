'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Module scope: evaluated once per runtime (server render + client hydration
// both re-evaluate the module fresh, then never again) — so the two agree
// except across an in-flight New Year's minute.
const YEAR = new Date().getFullYear();

/**
 * Footer — minimal colophon closing the archive with a quiet one-time scroll
 * reveal (plans/005-footer-reveal.md). Reduced motion renders statically.
 */
export function Footer() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { y: 44, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.75,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: { trigger: el, start: 'top 92%', once: true },
        },
      );
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <footer
      ref={ref}
      className="footer-stock relative flex flex-col items-center gap-8 px-6 pb-20 pt-24 text-center"
    >
      <p aria-hidden className="block w-24 border-t border-hairline" />
      <p className="font-body text-[0.75rem] text-smoke">
        A personal archive curated by Hardeep Dilip Shetty · {YEAR}
      </p>
    </footer>
  );
}
