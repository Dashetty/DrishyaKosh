import { expect, test } from '@playwright/test';

test.describe('Backend routes and Studio isolation', () => {
  test('GET /api/health reports healthy local fallback with no-store', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
    expect(res.headers()['cache-control']).toContain('no-store');
    const body = (await res.json()) as { ok: boolean; mode: string; db: string };
    expect(body.ok).toBe(true);
    expect(['local', 'supabase']).toContain(body.mode);
  });

  test('Studio API endpoints reject unauthenticated requests with 401', async ({ request }) => {
    const ytRes = await request.post('/api/studio/youtube', {
      data: { youtubeInput: 'wkoX0pEwSCw' },
    });
    expect(ytRes.status()).toBe(401);

    const thumbRes = await request.post('/api/studio/thumbnails', {
      multipart: {
        reelId: 'helvetica-trailer',
        source: 'youtube',
      },
    });
    expect(thumbRes.status()).toBe(401);
  });

  test('/studio loads without the public intro overlay and sets security headers', async ({
    page,
  }) => {
    const response = await page.goto('/studio');
    expect(response?.status()).toBe(200);
    expect(response?.headers()['x-frame-options']).toBe('DENY');
    expect(response?.headers()['x-robots-tag']).toContain('noindex');

    const hasIntroPending = await page.evaluate(() =>
      document.documentElement.classList.contains('intro-pending'),
    );
    expect(hasIntroPending).toBe(false);
    await expect(page.locator('[data-intro-overlay]')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('GET /robots.txt blocks /studio and /api/ and links sitemap.xml', async ({ request }) => {
    const robotsRes = await request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain('Disallow: /studio');
    expect(robotsText).toContain('Disallow: /api/');
    expect(robotsText).toContain('/sitemap.xml');

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapText = await sitemapRes.text();
    expect(sitemapText).toContain('<urlset');
  });

  test('deep-linking ?category=category-02 filters the Archive on initial load', async ({
    page,
  }) => {
    await page.addInitScript(() => sessionStorage.setItem('dk-intro', '1'));
    await page.goto('/?category=category-02');
    await expect(page.locator('.ri-row')).toHaveCount(3);
    await expect(page.getByRole('button', { name: /^MUSIC\b/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
