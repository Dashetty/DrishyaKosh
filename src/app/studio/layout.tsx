import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Studio — DrishyaKosh',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function StudioLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-ink text-bone font-body">{children}</div>;
}
