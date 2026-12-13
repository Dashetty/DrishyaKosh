# Server-only Supabase data layer with cached public Archive

Date: 2026-12-13

The public Archive reads Categories and published Reels through a `server-only` Data Access Layer (`src/lib/server/archive.ts`) wrapped in Next.js `unstable_cache` (`archive` tag, 3600s fallback) so public visitors trigger zero database queries per request. Curator Studio (`/studio`) authenticates one Curator through a timing-safe passphrase check, an HMAC-SHA256 `HttpOnly` session cookie, and a Postgres-backed rate limiter, then invalidates the `archive` cache tag on every write. All Supabase tables (`categories`, `reels`, `studio_rate_limits`) enforce Row Level Security with zero public policies so only the server-side secret API key (`SUPABASE_SECRET_KEY`, acting as `service_role`) reaches the database, and Reels move through `draft`, `published`, and `archived` states so permanent `DK-###` Catalog Numbers are never lost or reused.

## Considered Options

- Live uncached Supabase queries from the browser or per-request Server Components. Rejected because a traffic spike would hit Postgres connection limits and add database roundtrip latency to every public page load.
- Supabase Auth with an allowlisted Curator account for `/studio`. Rejected because a solo-curator archive does not need user-management tables or email delivery when a hardened scrypt passphrase, signed `HttpOnly` cookie, and Postgres-backed lockout already protect the single admin route.
- Overwriting `<youtube_id>.webp` in place in Supabase Storage. Rejected because public CDN caches serve stale thumbnails after a replacement; versioned `<youtube_id>-<timestamp>.webp` filenames bust caches immediately and old objects are deleted after the database update succeeds.
- Keeping `CategorySlug` and credit labels hardcoded to four categories in TypeScript. Rejected because adding a fifth Category in `/studio` would require a code deploy.

## Consequences

- `src/app/(archive)/page.tsx` renders as a Server Component, reading from Supabase when configured or falling back to `src/data/videos.ts` when environment variables are absent so local development and Playwright tests run without external credentials.
- Public layout chrome (`SmoothScroll`, `Grain`, `Cursor`, `LoadingScreen`) lives in `src/app/(archive)/layout.tsx`, leaving `/studio` with native scroll, native cursor, `noindex` headers, and no intro overlay.
- `supabase/0001_init.sql` enforces format checks on `youtube_id`, `duration` (including 1+ hour videos), `catalog_number` (no truncation at `DK-1000+`), immutable catalog numbers on update, advisory locks on sort assignment, and atomic `reorder_reels` and `reorder_categories` RPCs.
- Adding a Category in `/studio` immediately appears on `/` with its configured `credit_label` and next harmonized editorial ink from `EDITORIAL_INK_PALETTE`.
