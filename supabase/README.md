# Supabase setup for DrishyaKosh

The site keeps its data in Supabase. The server writes with the service_role
key. The browser never sees that key.

## 1. Create the project

1. Go to https://supabase.com/dashboard and create a project.
2. Wait until the project is ready.
3. Open SQL Editor, choose New query, paste `supabase/0001_init.sql`, and run it.
4. Make sure that the last query returns `categories = 4`, `reels = 12`, and
   `next_catalog_number = 13`.

The SQL file is safe to run again. It does not overwrite rows that already
exist.

## 2. Create `.env.local`

Create a file named `.env.local` in the project root. Add these values:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
STUDIO_PASSPHRASE=<your-studio-passphrase>
STUDIO_SESSION_SECRET=<a-long-random-string>
SUPABASE_THUMBNAIL_BUCKET=thumbnails
```

Get the first two values from Project Settings, then API:

- `NEXT_PUBLIC_SUPABASE_URL` is the Project URL.
- `SUPABASE_SERVICE_ROLE_KEY` is the `service_role` secret key. Do not use the
  `anon` key. Do not add a `NEXT_PUBLIC_` prefix to it.

Choose `STUDIO_PASSPHRASE` yourself. It is the one password for `/studio`.
Choose a long random value for `STUDIO_SESSION_SECRET`. This value signs the
login cookie.

The `.env*` pattern is already in `.gitignore`. Do not commit `.env.local`.

## 3. Restart the server

Stop `pnpm dev` and start it again. Next reads the environment file at start.

Open http://localhost:3000/studio and enter the passphrase.

## Bucket

The SQL creates a public bucket named `thumbnails`. The server writes one WebP
per reel with a name like `<youtube_id>.webp`. The public URL looks like this:

```text
https://<project-ref>.supabase.co/storage/v1/object/public/thumbnails/<youtube_id>.webp
```

## Access

The tables have RLS on and no policies. The `anon` and `authenticated` keys
cannot read or write the tables. The server uses the `service_role` key, which
bypasses RLS. Keep that key on the server only.
