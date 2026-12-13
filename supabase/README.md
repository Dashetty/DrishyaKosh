# Supabase setup for DrishyaKosh

The Archive stores Categories, Reels, and Studio login rate limits in Supabase. Only the server talks to Supabase with a secret API key (`sb_secret_...`). The browser never receives that key.

## Create the database schema

1. Go to https://supabase.com/dashboard and create a project.
2. Wait until the project finishes setup.
3. Open SQL Editor, choose New query, paste `supabase/0001_init.sql`, and run it.
4. Make sure that the final query returns `categories = 4`, `reels = 12`, and `next_catalog_number = 13`.

The SQL file is idempotent (safe to run again). It keeps existing rows and never rewinds the catalog number sequence.

## Configure `.env.local`

Copy `.env.example` to `.env.local` in the project root and fill in each value:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SECRET_KEY=sb_secret_<your-secret-key>
SUPABASE_THUMBNAIL_BUCKET=thumbnails
STUDIO_PASSPHRASE=<your-studio-passphrase>
STUDIO_SESSION_SECRET=<at-least-32-random-characters>
```

Get the first two values from Supabase Project Settings, then API Keys:

- `NEXT_PUBLIC_SUPABASE_URL` is the Project URL.
- `SUPABASE_SECRET_KEY` is the Secret key (`sb_secret_...`) from the Publishable and secret API keys tab. Do not use the Publishable key (`sb_publishable_...`), and do not add a `NEXT_PUBLIC_` prefix. Legacy `SUPABASE_SERVICE_ROLE_KEY` is still accepted as a fallback, but Supabase retires legacy JWT keys in early 2027.

Generate a strong `STUDIO_SESSION_SECRET` (at least 32 characters) in your terminal:

```bash
openssl rand -hex 32
```

For extra protection, you can replace `STUDIO_PASSPHRASE` with a pre-hashed `STUDIO_PASSPHRASE_HASH` (`scrypt$<saltHex>$<hashHex>`). The `.env*` pattern is in `.gitignore`. Do not commit `.env.local`.

## Start the server

1. Stop `pnpm dev` if it is running.
2. Start `pnpm dev` again so Next.js loads `.env.local`.
3. Open `http://localhost:3000/studio` and sign in with your passphrase.
4. Open `http://localhost:3000/api/health` to make sure that the database check returns `ok`.

When Supabase environment variables are absent (for example during local tests), the public Archive reads the local seed in `src/data/videos.ts`.

## Thumbnail storage

The SQL creates a public bucket named `thumbnails` with a 5 MB limit for WebP files. The server converts uploaded images and fetched YouTube stills to 1280x720 WebP and writes versioned filenames such as `<youtube_id>-<timestamp>.webp`. Versioned filenames prevent stale CDN copies when you replace a thumbnail, and the server deletes the old file after the database update succeeds.

## Access control

Row Level Security (database rules that block unauthorized rows) is on for `public.categories`, `public.reels`, and `public.studio_rate_limits` with no public policies. The `anon` and `authenticated` roles cannot read or write any table, sequence, or function. All public reads go through cached Next.js Server Components, and all writes go through authenticated server code.
