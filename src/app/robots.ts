import type { MetadataRoute } from 'next';

function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.VERCEL_URL ?? 'http://localhost:3000';
  const normalized = /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
  return normalized.replace(/\/+$/, '');
}

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/studio', '/studio/', '/api/'],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
