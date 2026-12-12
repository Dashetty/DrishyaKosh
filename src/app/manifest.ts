import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'DrishyaKosh — A Personal Archive of Moving Pictures',
    short_name: 'DrishyaKosh',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    // sRGB equivalent of --color-ink (oklch(15.2% 0.036 14deg)); manifests parse hex
    background_color: '#180507',
    theme_color: '#180507',
    lang: 'en',
    icons: [
      {
        src: '/favicons/favicon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/favicons/favicon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
