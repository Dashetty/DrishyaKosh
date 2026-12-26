-- DrishyaKosh backend schema (Supabase / PostgreSQL 15+).
-- Run this once in Supabase:
--   Dashboard -> SQL Editor -> New query -> paste this file -> Run.
-- Safe to run again on an existing database. Existing rows are preserved.

-- 1. Tables ---------------------------------------------------------------

create table if not exists public.categories (
  slug         text primary key
                 check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) between 1 and 64),
  number       text not null unique
                 check (number ~ '^[0-9]{2,3}$'),
  title        text not null
                 check (btrim(title) <> '' and char_length(title) <= 60),
  credit_label text not null default 'CREATOR'
                 check (btrim(credit_label) <> '' and char_length(credit_label) <= 32),
  sort         integer not null default 0
                 check (sort >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists categories_sort_idx
  on public.categories (sort, number);

create table if not exists public.reels (
  id               text primary key
                     check (id ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(id) between 1 and 120),
  youtube_id       text not null unique
                     check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  title            text not null
                     check (btrim(title) <> '' and char_length(title) <= 200),
  creator          text not null
                     check (btrim(creator) <> '' and char_length(creator) <= 120),
  year             integer not null
                     check (year between 1888 and 2100),
  genre            text not null
                     check (btrim(genre) <> '' and char_length(genre) <= 60),
  subgenre         text not null default ''
                     check (char_length(subgenre) <= 60),
  category         text not null
                     references public.categories (slug)
                     on update cascade
                     on delete restrict,
  duration         text not null
                     check (duration ~ '^([0-9]{1,2}:[0-5][0-9]:[0-5][0-9]|[0-9]{1,3}:[0-5][0-9])$'),
  curator_note     text not null default ''
                     check (char_length(curator_note) <= 400),
  note             text not null default ''
                     check (char_length(note) <= 2000),
  catalog_number   text not null unique
                     check (catalog_number ~ '^DK-[0-9]{3,}$'),
  status           text not null default 'draft'
                     check (status in ('draft', 'published', 'archived')),
  thumb_path       text
                     check (thumb_path is null or thumb_path ~ '^[A-Za-z0-9_-]{11}(?:-[0-9]+)?\.webp$'),
  thumb_updated_at timestamptz,
  sort             integer not null default 0
                     check (sort >= 0),
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint reels_published_requires_curator_note
    check (status <> 'published' or btrim(curator_note) <> '')
);

-- Fast public read path: covers published reels in display order.
create index if not exists reels_public_feed_idx
  on public.reels (category, sort, catalog_number)
  where status = 'published';

-- Non-partial category/order index for FK checks, Studio listings, and reorder_reels across all statuses.
create index if not exists reels_category_sort_idx
  on public.reels (category, sort, catalog_number);

-- Studio listing and sorting across draft, published, and archived states.
create index if not exists reels_status_updated_idx
  on public.reels (status, updated_at desc);

-- Serverless-safe rate limit table for /studio authentication attempts.
create table if not exists public.studio_rate_limits (
  key          text primary key
                 check (char_length(key) between 1 and 128),
  attempts     integer not null default 0
                 check (attempts >= 0),
  window_start timestamptz not null default now(),
  locked_until timestamptz
);

create index if not exists studio_rate_limits_window_idx
  on public.studio_rate_limits (window_start);

-- 2. Catalog sequence and formatting --------------------------------------
-- Catalog numbers (DK-001...) are permanent and never reused.
-- Formatting never truncates once the sequence passes 999 (DK-1000+).

create sequence if not exists public.catalog_number_seq
  start with 1
  increment by 1;

create or replace function public.format_catalog_number(p_value bigint)
returns text
language sql
immutable
set search_path = ''
as $$
  select 'DK-' || case
    when p_value < 1000 then lpad(p_value::text, 3, '0')
    else p_value::text
  end;
$$;

-- 3. Triggers -------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists set_categories_updated_at on public.categories;
create trigger set_categories_updated_at
before update on public.categories
for each row execute function public.set_updated_at();

create or replace function public.assign_category_sort()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.sort is null or new.sort <= 0 then
    perform pg_advisory_xact_lock(hashtext('dk:categories:order'));
    select coalesce(max(c.sort), 0) + 1
      into new.sort
      from public.categories c;
  end if;
  return new;
end;
$$;

drop trigger if exists assign_category_sort on public.categories;
create trigger assign_category_sort
before insert on public.categories
for each row execute function public.assign_category_sort();

create or replace function public.assign_reel_defaults()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_explicit bigint;
  v_last     bigint;
  v_called   boolean;
begin
  -- Serialize sort assignment per category so concurrent inserts never collide.
  perform pg_advisory_xact_lock(hashtext('dk:reels:cat:' || new.category));

  if new.catalog_number is null or btrim(new.catalog_number) = '' then
    new.catalog_number := public.format_catalog_number(nextval('public.catalog_number_seq'));
  else
    -- Serialize explicit sequence advances so concurrent manual DK-### inserts never race.
    perform pg_advisory_xact_lock(hashtext('dk:catalog_seq'));
    v_explicit := substring(new.catalog_number from '[0-9]+')::bigint;
    select last_value, is_called
      into v_last, v_called
      from public.catalog_number_seq;
    if not v_called or v_explicit > v_last then
      perform setval('public.catalog_number_seq', v_explicit, true);
    end if;
  end if;

  if new.sort is null or new.sort = 0 then
    select coalesce(max(r.sort), 0) + 1
      into new.sort
      from public.reels r
     where r.category = new.category;
  end if;

  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists assign_reel_defaults on public.reels;
create trigger assign_reel_defaults
before insert on public.reels
for each row execute function public.assign_reel_defaults();

create or replace function public.guard_reel_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.catalog_number is distinct from old.catalog_number then
    raise exception 'Catalog numbers are permanent and cannot be changed (% -> %)',
      old.catalog_number, new.catalog_number
      using errcode = '22023';
  end if;

  -- When moving a reel into another category without a new explicit sort,
  -- append it cleanly to the end of the destination category.
  if new.category is distinct from old.category and new.sort = old.sort then
    perform pg_advisory_xact_lock(hashtext('dk:reels:cat:' || new.category));
    select coalesce(max(r.sort), 0) + 1
      into new.sort
      from public.reels r
     where r.category = new.category;
  end if;

  if new.status = 'published' and old.published_at is null and new.published_at is null then
    new.published_at := now();
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists guard_reel_update on public.reels;
create trigger guard_reel_update
before update on public.reels
for each row execute function public.guard_reel_update();

-- 4. Atomic RPC functions -------------------------------------------------

create or replace function public.reorder_reels(
  p_category text,
  p_reel_ids text[]
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_expected integer;
  v_matched  integer;
begin
  if p_reel_ids is null or array_length(p_reel_ids, 1) is null then
    return;
  end if;

  perform pg_advisory_xact_lock(hashtext('dk:reels:cat:' || p_category));

  select count(*) into v_expected
    from (select distinct unnest(p_reel_ids) as id) d;

  if v_expected <> array_length(p_reel_ids, 1) then
    raise exception 'Duplicate reel ids in reorder payload'
      using errcode = '22023';
  end if;

  select count(*) into v_matched
    from public.reels r
   where r.category = p_category
     and r.id = any(p_reel_ids);

  if v_matched <> v_expected then
    raise exception 'One or more reel ids do not belong to category %', p_category
      using errcode = '22023';
  end if;

  with ordered as (
    select id, ord::integer as next_sort
      from unnest(p_reel_ids) with ordinality as t(id, ord)
  )
  update public.reels r
     set sort = o.next_sort
    from ordered o
   where r.id = o.id
     and r.category = p_category;
end;
$$;

create or replace function public.reorder_categories(p_slugs text[])
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_expected integer;
  v_matched  integer;
begin
  if p_slugs is null or array_length(p_slugs, 1) is null then
    return;
  end if;

  perform pg_advisory_xact_lock(hashtext('dk:categories:order'));

  select count(*) into v_expected
    from (select distinct unnest(p_slugs) as slug) d;

  if v_expected <> array_length(p_slugs, 1) then
    raise exception 'Duplicate category slugs in reorder payload'
      using errcode = '22023';
  end if;

  select count(*) into v_matched
    from public.categories c
   where c.slug = any(p_slugs);

  if v_matched <> v_expected then
    raise exception 'One or more category slugs do not exist'
      using errcode = '22023';
  end if;

  with ordered as (
    select slug, ord::integer as next_sort
      from unnest(p_slugs) with ordinality as t(slug, ord)
  )
  update public.categories c
     set sort = o.next_sort
    from ordered o
   where c.slug = o.slug;
end;
$$;

create or replace function public.check_studio_rate_limit(
  p_key             text,
  p_max_attempts    integer default 5,
  p_window_seconds  integer default 900,
  p_lockout_seconds integer default 900
)
returns table (
  allowed             boolean,
  remaining_attempts  integer,
  retry_after_seconds integer
)
language plpgsql
set search_path = ''
as $$
declare
  v_now         timestamptz := now();
  v_row         public.studio_rate_limits%rowtype;
  v_next_count  integer;
  v_locked_till timestamptz;
begin
  -- Serialize concurrent login attempts for the same hashed IP key.
  perform pg_advisory_xact_lock(hashtext('dk:rate:' || p_key));

  -- Opportunistic cleanup of stale records older than 24 hours.
  delete from public.studio_rate_limits
   where window_start < v_now - interval '24 hours'
     and (locked_until is null or locked_until < v_now);

  select * into v_row
    from public.studio_rate_limits
   where key = p_key
   for update;

  if found and v_row.locked_until is not null and v_row.locked_until > v_now then
    return query select
      false,
      0,
      greatest(1, ceil(extract(epoch from (v_row.locked_until - v_now)))::integer);
    return;
  end if;

  if not found or v_row.window_start + make_interval(secs => p_window_seconds) <= v_now then
    v_next_count := 1;
    v_locked_till := case
      when v_next_count >= p_max_attempts then v_now + make_interval(secs => p_lockout_seconds)
      else null
    end;

    insert into public.studio_rate_limits (key, attempts, window_start, locked_until)
    values (p_key, v_next_count, v_now, v_locked_till)
    on conflict (key) do update
      set attempts = excluded.attempts,
          window_start = excluded.window_start,
          locked_until = excluded.locked_until;
  else
    v_next_count := v_row.attempts + 1;
    v_locked_till := case
      when v_next_count >= p_max_attempts then v_now + make_interval(secs => p_lockout_seconds)
      else null
    end;

    update public.studio_rate_limits
       set attempts = v_next_count,
           locked_until = v_locked_till
     where key = p_key;
  end if;

  if v_locked_till is not null then
    return query select false, 0, p_lockout_seconds;
  else
    return query select true, greatest(0, p_max_attempts - v_next_count), 0;
  end if;
end;
$$;

create or replace function public.clear_studio_rate_limit(p_key text)
returns void
language sql
set search_path = ''
as $$
  delete from public.studio_rate_limits where key = p_key;
$$;

-- 5. Seed the four categories ---------------------------------------------

insert into public.categories (slug, number, title, credit_label, sort) values
  ('category-01', '01', 'Design',      'SPEAKER',  1),
  ('category-02', '02', 'Music',       'ARTIST',   2),
  ('category-03', '03', 'Cinema',      'DIRECTOR', 3),
  ('category-04', '04', 'Short Films', 'CREATOR',  4)
on conflict (slug) do nothing;

-- 6. Seed the twelve reels ------------------------------------------------
-- Data matches src/data/videos.ts. Existing rows are never overwritten.

insert into public.reels
  (id, youtube_id, title, creator, year, genre, category, duration,
   curator_note, note, subgenre, catalog_number, status, sort, published_at)
values
  ('helvetica-trailer', 'wkoX0pEwSCw', 'Helvetica', 'Gary Hustwit', 2007,
   'Documentary', 'category-01', '2:19',
   'The typeface that became the atmosphere we all breathe.', '', '', 'DK-001', 'published', 1, now()),

  ('objectified-trailer', 'S9E2D2PaIcI', 'Objectified', 'Gary Hustwit', 2009,
   'Documentary', 'category-01', '1:46',
   'Every object in your room was decided by someone.', '', '', 'DK-002', 'published', 2, now()),

  ('paula-scher-ted', 'atn22-bmTPU', 'Great Design Is Serious, Not Solemn', 'Paula Scher', 2008,
   'Talk', 'category-01', '21:30',
   'Serious work made with a grin — the whole craft in one talk.', '', '', 'DK-003', 'published', 3, now()),

  ('take-on-me', 'djV11Xbc914', 'Take On Me', 'a-ha', 1985,
   'Music Video', 'category-02', '3:53',
   'A pencil sketch that learned to dance.', '', '', 'DK-004', 'published', 1, now()),

  ('sledgehammer', 'OJWJE0x7T4Q', 'Sledgehammer', 'Peter Gabriel', 1986,
   'Music Video', 'category-02', '5:07',
   'Stop-motion as a love language.', '', '', 'DK-005', 'published', 2, now()),

  ('thriller', 'sOnqjkJTMaA', 'Thriller', 'Michael Jackson', 1983,
   'Music Video', 'category-02', '13:42',
   'The night the music video grew a screenplay.', '', '', 'DK-006', 'published', 3, now()),

  ('kurosawa-composing', 'doaQC-S8de8', 'Kurosawa — Composing Movement', 'Every Frame a Painting', 2015,
   'Video Essay', 'category-03', '8:29',
   'Where the camera stops is where the meaning starts.', '', '', 'DK-007', 'published', 1, now()),

  ('keaton-gag', 'UWEjxkkB8Xs', 'Buster Keaton — The Art of the Gag', 'Every Frame a Painting', 2015,
   'Video Essay', 'category-03', '8:17',
   'Stunts no insurer would approve today, done with a straight face.', '', '', 'DK-008', 'published', 2, now()),

  ('editor-feel', '3Q3eITC01Fg', 'How Does an Editor Think and Feel?', 'Every Frame a Painting', 2016,
   'Video Essay', 'category-03', '9:25',
   'Editing is rhythm before it is technique.', '', '', 'DK-009', 'published', 3, now()),

  ('shining-trailer', 'S014oGZiSdI', 'The Shining — Official Trailer', 'Stanley Kubrick', 1980,
   'Trailer', 'category-03', '1:59',
   'An elevator of blood as a marketing strategy.', '', '', 'DK-010', 'published', 4, now()),

  ('car-rains', 'acxz7hUwwEU', 'Every time I wash my car, it rains.', 'Luda', 2023,
   'Short Film', 'category-04', '11:10',
   'A deadpan prophecy — the sky as an unpaid car-wash critic.', '', '', 'DK-011', 'published', 1, now()),

  ('got-any-hobbies', 'NFm2Xjx61Q8', '“Got any hobbies?”', 'Luda', 2023,
   'Short Film', 'category-04', '8:27',
   'One question, and a whole life quietly unspooling from it.', '', '', 'DK-012', 'published', 2, now())
on conflict do nothing;

-- 7. Sync catalog sequence without skipping DK-013 or rewinding -----------

do $$
declare
  v_max    bigint;
  v_last   bigint;
  v_called boolean;
begin
  select coalesce(max(substring(catalog_number from '[0-9]+')::bigint), 0)
    into v_max
    from public.reels;

  select last_value, is_called
    into v_last, v_called
    from public.catalog_number_seq;

  if not v_called or v_last < greatest(v_max, 12) then
    perform setval('public.catalog_number_seq', greatest(v_max, 12), true);
  end if;
end $$;

-- 8. Row Level Security and least-privilege grants ------------------------
-- RLS is enabled with zero public policies so anon and authenticated keys
-- cannot read or write tables directly. Only the server-side service_role
-- accesses these objects.

alter table public.categories enable row level security;
alter table public.reels enable row level security;
alter table public.studio_rate_limits enable row level security;

revoke all on public.categories from public, anon, authenticated;
revoke all on public.reels from public, anon, authenticated;
revoke all on public.studio_rate_limits from public, anon, authenticated;
revoke all on sequence public.catalog_number_seq from public, anon, authenticated;
revoke execute on function public.format_catalog_number(bigint) from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.assign_category_sort() from public, anon, authenticated;
revoke execute on function public.assign_reel_defaults() from public, anon, authenticated;
revoke execute on function public.guard_reel_update() from public, anon, authenticated;
revoke execute on function public.reorder_reels(text, text[]) from public, anon, authenticated;
revoke execute on function public.reorder_categories(text[]) from public, anon, authenticated;
revoke execute on function public.check_studio_rate_limit(text, integer, integer, integer) from public, anon, authenticated;
revoke execute on function public.clear_studio_rate_limit(text) from public, anon, authenticated;

grant usage on schema public to service_role;
grant select, insert, update, delete on public.categories to service_role;
grant select, insert, update, delete on public.reels to service_role;
grant select, insert, update, delete on public.studio_rate_limits to service_role;
grant usage, select on sequence public.catalog_number_seq to service_role;
grant execute on function public.format_catalog_number(bigint) to service_role;
grant execute on function public.set_updated_at() to service_role;
grant execute on function public.assign_category_sort() to service_role;
grant execute on function public.assign_reel_defaults() to service_role;
grant execute on function public.guard_reel_update() to service_role;
grant execute on function public.reorder_reels(text, text[]) to service_role;
grant execute on function public.reorder_categories(text[]) to service_role;
grant execute on function public.check_studio_rate_limit(text, integer, integer, integer) to service_role;
grant execute on function public.clear_studio_rate_limit(text) to service_role;

-- 9. Thumbnail storage bucket ---------------------------------------------
-- Public bucket serves versioned WebP thumbnails directly from Supabase CDN.
-- Uploads happen strictly on the server via service_role.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('thumbnails', 'thumbnails', true, 5242880, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 10. Verification --------------------------------------------------------
-- On a fresh database, expect categories = 4, reels = 12, next_catalog_number = 13.

select
  (select count(*) from public.categories) as categories,
  (select count(*) from public.reels) as reels,
  (
    select case when is_called then last_value + 1 else last_value end
      from public.catalog_number_seq
  ) as next_catalog_number;
