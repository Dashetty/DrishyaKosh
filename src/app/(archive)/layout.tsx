import type { ReactNode } from 'react';
import { SmoothScroll } from '@/lib/smooth-scroll';
import { Grain } from '@/components/Grain';
import { Cursor } from '@/components/Cursor';
import { LoadingScreen } from '@/components/LoadingScreen';

export default function ArchiveLayout({ children }: { children: ReactNode }) {
  return (
    <SmoothScroll>
      <Grain />
      <Cursor />
      <LoadingScreen />
      <div id="page-content">{children}</div>
    </SmoothScroll>
  );
}
