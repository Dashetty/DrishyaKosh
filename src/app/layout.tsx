import type { Metadata, Viewport } from 'next';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import './globals.css';

const title = 'DrishyaKosh — A Personal Archive of Moving Pictures';
const description =
  'Handpicked, not algorithmic. A curated film archive of YouTube videos, presented as one continuous reel — curated by Hardeep Dilip Shetty.';

const siteUrl = (() => {
  const raw = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.VERCEL_URL ?? 'http://localhost:3000';
  return /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
})();

export const metadata: Metadata = {
  title,
  description,
  metadataBase: new URL(siteUrl),
  icons: {
    icon: [
      { url: '/favicons/favicon.ico', sizes: 'any', type: 'image/x-icon' },
      ...[16, 32, 48, 64, 128, 192, 512].map((size) => ({
        url: `/favicons/favicon-${size}x${size}.png`,
        sizes: `${size}x${size}`,
        type: 'image/png',
      })),
    ],
    apple: {
      url: '/favicons/favicon-180x180.png',
      sizes: '180x180',
      type: 'image/png',
    },
  },
};

export const viewport: Viewport = {
  // #3b0f16 matches the opening Prelude maroon (--color-landing) on first paint;
  // Prelude's IntersectionObserver shifts it to #180507 (--color-ink) as you scroll into the Archive.
  themeColor: '#3b0f16',
  colorScheme: 'dark',
  // cover viewports report real env(safe-area-inset-*) values — without it
  // the fixed-chrome insets (the mark, the loader's skip button) read 0
  // and do nothing. The page is edge-to-edge ink, so bleeding under the
  // notch is harmless.
  viewportFit: 'cover',
};

/** Runs before first paint: flags the intro for the public Archive once per session. */
const introFlagScript = `try{if(!location.pathname.startsWith("/studio")&&!sessionStorage.getItem("dk-intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("intro-pending")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: introFlagScript }} />
        {/* Display face (LCP wordmark + all display text) — preloaded so the
            font-display: block wall lifts on the first paint of the LCP text */}
        <link
          rel="preload"
          href="/fonts/Unbounded-Variable.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {/* Handwritten accent face (font-display: block) — preloaded ahead of
            first paint so Prelude marks never block */}
        <link
          rel="preload"
          href="/fonts/litterbox-icg.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {/* Loading screen faces + mask art — all tiny, and the overlay is the
            first thing painted, so none of it may arrive late */}
        <link
          rel="preload"
          href="/fonts/brahmos-bold-digits.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/brahmos-devanagari-medium-subset.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/loader/mark-chest.svg"
          as="image"
          media="(min-width: 768px)"
          fetchPriority="high"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/loader/mark-ring.svg"
          as="image"
          media="(min-width: 768px)"
          crossOrigin="anonymous"
        />
        {/* P22 Parrish Roman dresses every Curator's Note in the Archive and
            opened Ticket, so preload it ahead of first scroll. */}
        <link
          rel="preload"
          href="/fonts/p22-parrish-roman.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {/* Trailing content domain — ticket thumbnails (ytimg). Nothing
            embeds a YouTube player, so no nocookie preconnect. */}
        <link rel="preconnect" href="https://i.ytimg.com" />
      </head>
      <body className="min-h-full overflow-x-clip">
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
