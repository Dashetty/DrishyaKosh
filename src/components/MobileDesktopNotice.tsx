'use client';

import { useEffect, useRef, useState } from 'react';
import { MobileWipHairline } from './MobileWipHairline';

/**
 * Full-screen mobile stage shown on screens narrower than 768px.
 * Hides the desktop archive completely (no preview or "continue anyway")
 * and puts the animated Hairline WIP figure and wordmark center stage.
 */
export function MobileDesktopNotice() {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — leave button ready */
    }
  };

  return (
    <section
      aria-label="Desktop viewing notice"
      data-mobile-desktop-notice=""
      className="fixed inset-0 z-[105] flex h-[100dvh] w-full flex-col items-center justify-center overflow-hidden overscroll-none bg-landing px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-bone md:hidden"
    >
      <div className="flex w-full max-w-sm flex-col items-center">
        {/* Group 1: Brand mark (brought down into the centered stage) */}
        <header className="flex flex-col items-center gap-1.5">
          <span className="font-display text-sm leading-[1.1] tracking-[0.2em] text-bone uppercase">
            DrishyaKosh
          </span>
          <span lang="hi" className="font-deva text-[13px] leading-[1.3] text-amber">
            दृश्यकोश
          </span>
        </header>

        {/* Group 2: Animated Hairline WIP construction centerpiece */}
        <div className="mt-8 w-full flex justify-center">
          <MobileWipHairline />
        </div>

        {/* Group 3: Message (grouped tightly inside, 2× space from diagram above) */}
        <div className="mt-8 flex flex-col items-center gap-2.5">
          <h1 className="max-w-[24ch] text-balance font-display text-[1.125rem] leading-[1.25] tracking-[-0.01em] text-bone">
            DrishyaKosh is built for a wider screen.
          </h1>
          <p className="font-meta text-xs leading-[1.3] tracking-[0.14em] text-amber uppercase">
            Mobile support is WIP
          </p>
        </div>

        {/* Group 4: Single primary action + quiet hint */}
        <div className="mt-7 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => void copyLink()}
            className="inline-flex min-h-11 items-center justify-center rounded-sm border border-amber/50 bg-amber/12 px-6 py-2.5 font-meta text-xs leading-none tracking-[0.14em] text-amber uppercase transition-colors hover:bg-amber/20 active:bg-amber/25 focus-visible:outline-2 focus-visible:outline-amber"
          >
            {copied ? 'Link copied' : 'Copy link'}
          </button>
          <p className="font-meta text-xs leading-[1.4] tracking-[0.12em] text-bone-dim uppercase">
            Open on desktop
          </p>
        </div>
      </div>
    </section>
  );
}
