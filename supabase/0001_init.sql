-- DrishyaKosh backend schema.
-- Run this once in the Supabase SQL editor:
--   Dashboard -> SQL Editor -> New query -> paste this file -> Run.
-- It is safe to run again. Existing rows and edits are not overwritten.

-- 1. Tables ---------------------------------------------------------------

create table if not exists public.categories (
  slug   text primary key,
  number text not null,
  title  text not null
);

create table if not exists public.reels (
  id             text primary key,
  youtube_id     text not null unique,
  title          text not null,
  creator        text not null,
  year           integer not null check (year between 1900 and 2100),
  genre          text not null,
  category       text not null references public.categories (slug)
                   on update cascade on delete restrict,
  duration       text not null check (duration ~ '^[0-9]{1,3}:[0-5][0-9]$'),
  curator_note   text not null default '',
  note           text not null default '',
  subgenre       text not null default '',
  catalog_number text not null unique check (catalog_number ~ '^DK-[0-9]{3,}$'),
  thumb_path     text,
  sort           integer not null default 0,
  created_at     timestamptz not null default now()
);

create index if not exists reels_category_sort_idx
  on public.reels (category, sort, catalog_number);

-- 2. Catalog number -------------------------------------------------------
-- A sequence gives each new reel the next DK-00N once, at write time.
-- A gap is possible if an insert fails. A catalog number is never reused.

create sequence if not exists public.catalog_number_seq
  start with 13
  increment by 1;

create or replace function public.assign_reel_defaults()
returns trigger
language plpgsql
as $$
begin
  if new.catalog_number is null or new.catalog_number = '' then
    new.catalog_number :=
      'DK-' || lpad(nextval('public.catalog_number_seq')::text, 3, '0');
  end if;

  if new.sort is null or new.sort = 0 then
    select coalesce(max(sort), 0) + 1
      into new.sort
      from public.reels
     where category = new.category;
  end if;

  return new;
end;
$$;

drop trigger if exists assign_reel_defaults on public.reels;

create trigger assign_reel_defaults
before insert on public.reels
for each row execute function public.assign_reel_defaults();

-- 3. Seed the four categories --------------------------------------------

insert into public.categories (slug, number, title) values
  ('category-01', '01', 'Design'),
  ('category-02', '02', 'Music'),
  ('category-03', '03', 'Cinema'),
  ('category-04', '04', 'Short Films')
on conflict (slug) do nothing;

-- 4. Seed the twelve reels ------------------------------------------------
-- Data copied from src/data/videos.ts. Sort keeps the current order.

insert into public.reels
  (id, youtube_id, title, creator, year, genre, category, duration,
   curator_note, note, subgenre, catalog_number, sort)
values
  ('helvetica-trailer', 'wkoX0pEwSCw', 'Helvetica', 'Gary Hustwit', 2007,
   'Documentary', 'category-01', '2:19',
   'The typeface that became the atmosphere we all breathe.', '', '', 'DK-001', 1),

  ('objectified-trailer', 'S9E2D2PaIcI', 'Objectified', 'Gary Hustwit', 2009,
   'Documentary', 'category-01', '1:46',
   'Every object in your room was decided by someone.', '', '', 'DK-002', 2),

  ('paula-scher-ted', 'atn22-bmTPU', 'Great Design Is Serious, Not Solemn', 'Paula Scher', 2008,
   'Talk', 'category-01', '21:30',
   'Serious work made with a grin — the whole craft in one talk.', '', '', 'DK-003', 3),

  ('take-on-me', 'djV11Xbc914', 'Take On Me', 'a-ha', 1985,
   'Music Video', 'category-02', '3:53',
   'A pencil sketch that learned to dance.', '', '', 'DK-004', 1),

  ('sledgehammer', 'OJWJE0x7T4Q', 'Sledgehammer', 'Peter Gabriel', 1986,
   'Music Video', 'category-02', '5:07',
   'Stop-motion as a love language.', '', '', 'DK-005', 2),

  ('thriller', 'sOnqjkJTMaA', 'Thriller', 'Michael Jackson', 1983,
   'Music Video', 'category-02', '13:42',
   'The night the music video grew a screenplay.', '', '', 'DK-006', 3),

  ('kurosawa-composing', 'doaQC-S8de8', 'Kurosawa — Composing Movement', 'Every Frame a Painting', 2015,
   'Video Essay', 'category-03', '8:29',
   'Where the camera stops is where the meaning starts.', '', '', 'DK-007', 1),

  ('keaton-gag', 'UWEjxkkB8Xs', 'Buster Keaton — The Art of the Gag', 'Every Frame a Painting', 2015,
   'Video Essay', 'category-03', '8:17',
   'Stunts no insurer would approve today, done with a straight face.', '', '', 'DK-008', 2),

  ('editor-feel', '3Q3eITC01Fg', 'How Does an Editor Think and Feel?', 'Every Frame a Painting', 2016,
   'Video Essay', 'category-03', '9:25',
   'Editing is rhythm before it is technique.', '', '', 'DK-009', 3),

  ('shining-trailer', 'S014oGZiSdI', 'The Shining — Official Trailer', 'Stanley Kubrick', 1980,
   'Trailer', 'category-03', '1:59',
   'An elevator of blood as a marketing strategy.', '', '', 'DK-010', 4),

  ('car-rains', 'acxz7hUwwEU', 'Every time I wash my car, it rains.', 'Luda', 2023,
   'Short Film', 'category-04', '11:10',
   'A deadpan prophecy — the sky as an unpaid car-wash critic.', '', '', 'DK-011', 1),

  ('got-any-hobbies', 'NFm2Xjx61Q8', '“Got any hobbies?”', 'Luda', 2023,
   'Short Film', 'category-04', '8:27',
   'One question, and a whole life quietly unspooling from it.', '', '', 'DK-012', 2)
on conflict do nothing;

-- 5. Move the sequence past the seed --------------------------------------
-- This keeps the next number above every stored number.

select setval(
  'public.catalog_number_seq',
  greatest(
    (select last_value from public.catalog_number_seq),
    coalesce((select max(substring(catalog_number from '[0-9]+')::int)
                from public.reels), 0),
    12
  ),
  true
);

-- 6. Access ---------------------------------------------------------------
-- RLS is on. There are no policies on purpose, so the public keys
-- (anon and authenticated) cannot read or write these tables.
-- The server uses the service_role key. That role bypasses RLS.

alter table public.categories enable row level security;
alter table public.reels enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on public.categories to service_role;
grant select, insert, update, delete on public.reels to service_role;
grant usage, select on sequence public.catalog_number_seq to service_role;
grant execute on function public.assign_reel_defaults() to service_role;

revoke all on public.categories from anon, authenticated;
revoke all on public.reels from anon, authenticated;
revoke all on sequence public.catalog_number_seq from anon, authenticated;
revoke execute on function public.assign_reel_defaults() from anon, authenticated;

-- 7. Thumbnail bucket -----------------------------------------------------
-- Public read gives the site a plain image URL. Writes stay with the
-- service role. A public bucket serves objects without a storage policy,
-- so no public storage policy is added.

insert into storage.buckets (id, name, public)
values ('thumbnails', 'thumbnails', true)
on conflict (id) do update set public = excluded.public;

update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/webp']
 where id = 'thumbnails';

-- 8. Check the result -----------------------------------------------------
-- Expect categories = 4, reels = 12, next_catalog_number = 13.

select
  (select count(*) from public.categories) as categories,
  (select count(*) from public.reels) as reels,
  (select last_value + 1 from public.catalog_number_seq) as next_catalog_number;
