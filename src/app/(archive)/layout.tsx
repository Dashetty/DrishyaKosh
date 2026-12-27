import type { ReactNode } from 'react';
import { SmoothScroll } from '@/lib/smooth-scroll';
import { Grain } from '@/components/Grain';
import { Cursor } from '@/components/Cursor';
import { LoadingScreen } from '@/components/LoadingScreen';
import { MobileDesktopNotice } from '@/components/MobileDesktopNotice';

export default function ArchiveLayout({ children }: { children: ReactNode }) {
  return (
    <SmoothScroll>
      <Grain />
      <Cursor />
      <LoadingScreen />
      <MobileDesktopNotice />
      <div id="page-content" className="hidden md:block">
        <a
          href="#section-carousel"
          className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-4 focus-visible:left-4 focus-visible:z-[110] focus-visible:rounded-sm focus-visible:border focus-visible:border-amber focus-visible:bg-ink focus-visible:px-4 focus-visible:py-2.5 focus-visible:font-meta focus-visible:text-xs focus-visible:tracking-[0.2em] focus-visible:text-bone focus-visible:uppercase focus-visible:shadow-paper-compact"
        >
          Skip to archive
        </a>
        {children}
      </div>
    </SmoothScroll>
  );
}
