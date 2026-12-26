'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useReducedMotion } from '@/lib/useReducedMotion';

type CursorState = {
  visibility: 'hidden' | 'visible';
  hover: 'default' | 'interactive';
  cue: 'idle' | 'catch' | 'release';
};

const INTERACTIVE_SELECTOR = 'a, button, [data-frame], .ri-row';

/** Aperture cursor — center dot + contracting ring, fine pointers only. */
export function Cursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);
  const cueLabelRef = useRef<HTMLSpanElement>(null);
  const cueStepRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const cue = cueRef.current;
    const cueLabel = cueLabelRef.current;
    const cueStep = cueStepRef.current;
    if (!dot || !ring || !cue || !cueLabel || !cueStep) return;
    if (typeof dot.showPopover !== 'function') return;
    const cueSegments = cue.querySelectorAll<HTMLElement>('.aperture-cue-seg');

    // A modal dialog lives in the browser's top layer, above every z-index.
    // The cursor uses the manual popover top layer instead, so it can sit
    // over the opened ticket rather than behind its dimmed backdrop.
    dot.showPopover();
    ring.showPopover();
    cue.showPopover();

    // Only hide the native cursor once the aperture is actually wired up, so a
    // slow/failed hydration never leaves fine pointers with no cursor at all.
    const root = document.documentElement;
    root.dataset.cursor = 'fine';

    const state: CursorState = {
      visibility: 'hidden',
      hover: 'default',
      cue: 'idle',
    };

    let lastMouseX = window.innerWidth / 2;
    let lastMouseY = window.innerHeight / 2;

    const ctx = gsap.context(() => {
      gsap.set([dot, ring], { xPercent: -50, yPercent: -50, opacity: 0, scale: 1 });
      gsap.set(cue, {
        opacity: 0,
        scale: 0.94,
        xPercent: 0,
        yPercent: -50,
        x: lastMouseX > window.innerWidth - 240 ? lastMouseX - 216 : lastMouseX + 20,
        y: lastMouseY - 12,
      });
    });
    const ringX = gsap.quickTo(ring, 'x', { duration: 0.24, ease: 'power3.out' });
    const ringY = gsap.quickTo(ring, 'y', { duration: 0.24, ease: 'power3.out' });
    const dotX = gsap.quickTo(dot, 'x', { duration: 0.1, ease: 'power2.out' });
    const dotY = gsap.quickTo(dot, 'y', { duration: 0.1, ease: 'power2.out' });
    const cueX = gsap.quickTo(cue, 'x', { duration: 0.2, ease: 'power3.out' });
    const cueY = gsap.quickTo(cue, 'y', { duration: 0.2, ease: 'power3.out' });

    const positionCue = (x: number, y: number) => {
      cueX(x > window.innerWidth - 240 ? x - 216 : x + 20);
      cueY(y - 12);
    };

    // A dialog opened after the cursor was shown lands on top of it. Re-showing
    // each popover moves it back to the end of the top layer, above the dialog.
    const raise = () => {
      for (const el of [dot, ring, cue]) {
        if (el.matches(':popover-open')) {
          el.hidePopover();
          el.showPopover();
        }
      }
    };
    const onToggle = (event: Event) => {
      const target = event.target;
      if (target instanceof HTMLDialogElement && target.open) {
        requestAnimationFrame(raise);
      }
    };
    document.addEventListener('toggle', onToggle, true);

    const onMove = (e: MouseEvent) => {
      if (state.visibility === 'hidden') {
        state.visibility = 'visible';
        gsap.to([dot, ring], { opacity: 1, duration: 0.22, ease: 'power3.out', overwrite: 'auto' });
      }
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      ringX(e.clientX);
      ringY(e.clientY);
      dotX(e.clientX);
      dotY(e.clientY);
      positionCue(e.clientX, e.clientY);
    };

    const onScrollCue = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          state: 'idle' | 'catch' | 'release';
          progress: number;
          step: number;
          total: number;
        }>
      ).detail;
      if (!detail) return;
      if (state.visibility === 'hidden' && detail.state !== 'idle') {
        lastMouseX = window.innerWidth / 2;
        lastMouseY = window.innerHeight / 2;
        positionCue(lastMouseX, lastMouseY);
      }
      state.cue = detail.state;
      cue.dataset.state = detail.state;
      cueSegments.forEach((seg, i) => {
        const segFill = Math.max(0, Math.min(1, detail.progress * 4 - i));
        const fill = seg.querySelector<HTMLElement>('.aperture-cue-seg-fill');
        fill?.style.setProperty('--seg-fill', String(segFill));
        if (segFill >= 0.99) {
          seg.dataset.filled = 'true';
        } else {
          delete seg.dataset.filled;
        }
      });
      if (detail.state === 'catch') {
        cueLabel.textContent = 'TITLE CARD';
        cueStep.textContent = `${Math.max(1, detail.step)}/${detail.total}`;
        gsap.to(cue, {
          opacity: 1,
          scale: 1,
          duration: 0.18,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      } else if (detail.state === 'release') {
        cueLabel.textContent = 'TITLE CARD';
        cueStep.textContent = `${Math.max(1, detail.step)}/${detail.total}`;
        gsap.to(cue, {
          opacity: 1,
          scale: 1,
          duration: 0.14,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      } else {
        gsap.to(cue, {
          opacity: 0,
          scale: 0.94,
          duration: 0.18,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }
    };

    const onOver = (e: MouseEvent) => {
      const interactive = (e.target as Element | null)?.closest?.(INTERACTIVE_SELECTOR) ?? null;
      if (!interactive || state.hover === 'interactive') return;
      state.hover = 'interactive';
      gsap.to(ring, { scale: 0.55, duration: 0.18, ease: 'power3.out', overwrite: 'auto' });
      gsap.to(dot, { scale: 0.5, duration: 0.18, ease: 'power3.out', overwrite: 'auto' });
    };
    const onOut = (e: MouseEvent) => {
      const fromInteractive =
        (e.target as Element | null)?.closest?.(INTERACTIVE_SELECTOR) ?? null;
      if (!fromInteractive) return;
      const toInteractive =
        (e.relatedTarget as Element | null)?.closest?.(INTERACTIVE_SELECTOR) ?? null;
      if (toInteractive) return;
      if (state.hover !== 'default') {
        state.hover = 'default';
        gsap.to(ring, { scale: 1, duration: 0.22, ease: 'power3.out', overwrite: 'auto' });
        gsap.to(dot, { scale: 1, duration: 0.22, ease: 'power3.out', overwrite: 'auto' });
      }
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('dk:scroll-cue', onScrollCue);
    document.addEventListener('mouseover', onOver, true);
    document.addEventListener('mouseout', onOut, true);
    return () => {
      gsap.killTweensOf([dot, ring, cue]);
      ctx.revert();
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('dk:scroll-cue', onScrollCue);
      document.removeEventListener('mouseover', onOver, true);
      document.removeEventListener('mouseout', onOut, true);
      document.removeEventListener('toggle', onToggle, true);
      for (const el of [dot, ring, cue]) {
        if (el.matches(':popover-open')) el.hidePopover();
      }
      delete root.dataset.cursor;
    };
  }, [reduced]);

  return (
    <>
      <div ref={dotRef} popover="manual" aria-hidden className="aperture aperture-dot" />
      <div ref={ringRef} popover="manual" aria-hidden className="aperture aperture-ring" />
      <div
        ref={cueRef}
        popover="manual"
        aria-hidden
        data-scroll-cue=""
        data-state="idle"
        className="aperture aperture-cue"
      >
        <div className="aperture-cue-head">
          <span ref={cueLabelRef} className="aperture-cue-label">
            TITLE CARD
          </span>
          <span ref={cueStepRef} className="aperture-cue-step">
            1/4
          </span>
        </div>
        <div className="aperture-cue-segments">
          <span className="aperture-cue-seg" data-seg="0">
            <span className="aperture-cue-seg-fill" />
          </span>
          <span className="aperture-cue-seg" data-seg="1">
            <span className="aperture-cue-seg-fill" />
          </span>
          <span className="aperture-cue-seg" data-seg="2">
            <span className="aperture-cue-seg-fill" />
          </span>
          <span className="aperture-cue-seg" data-seg="3">
            <span className="aperture-cue-seg-fill" />
          </span>
        </div>
      </div>
    </>
  );
}
