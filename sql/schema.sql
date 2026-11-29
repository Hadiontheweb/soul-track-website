-- ============================================================================
-- Obscura — Supabase schema (PostgreSQL + Row Level Security + Storage)
-- Run this in Supabase Studio → SQL Editor against a fresh project.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Users Profile Table
-- ---------------------------------------------------------------------------
create table if not exists profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique not null,
  full_name text not null,
  avatar_url text,
  bio text,
  location text,
  website text,
  created_at timestamp with time zone default now()
);

-- ---------------------------------------------------------------------------
-- Photos Table
-- ---------------------------------------------------------------------------
create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles (id) on delete cascade,
  title text not null,
  description text,
  category text default 'All',
  tags text[] default '{}',
  published boolean not null default true,
  image_url text not null,
  thumbnail_url text not null,
  location text,
  storage_path text,
  thumbnail_path text,
  blur_hash text,
  width int not null,
  height int not null,
  camera_make text,
  camera_model text,
  focal_length text,
  aperture text,
  shutter_speed text,
  iso int,
  dominant_colors text[],            -- array of dominant hex color codes
  curated_order int default 0,
  views_count int default 0,
  downloads_count int default 0,
  likes_count int default 0,
  created_at timestamp with time zone default now()
);

alter table public.photos add column if not exists location text;
alter table public.photos add column if not exists storage_path text;
alter table public.photos add column if not exists thumbnail_path text;

create index if not exists photos_category_idx on photos (category);
create index if not exists photos_created_idx on photos (created_at desc);

-- ---------------------------------------------------------------------------
-- Likes Table
-- ---------------------------------------------------------------------------
create table if not exists photo_likes (
  user_id uuid references profiles (id) on delete cascade,
  photo_id uuid references photos (id) on delete cascade,
  created_at timestamp with time zone default now(),
  primary key (user_id, photo_id)
);

-- ---------------------------------------------------------------------------
-- Collections Table
-- ---------------------------------------------------------------------------
create table if not exists collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles (id) on delete cascade,
  title text not null,
  description text,
  is_private boolean default false,
  created_at timestamp with time zone default now()
);

create table if not exists collection_items (
  collection_id uuid references collections (id) on delete cascade,
  photo_id uuid references photos (id) on delete cascade,
  added_at timestamp with time zone default now(),
  primary key (collection_id, photo_id)
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
-- CREATE OR REPLACE FUNCTION handle_new_user() ... create profile on signup
create or replace function public.handle_new_user()
returns trigger
security definer set search_path = public
language plpgsql
as $$
begin
  insert into public.profiles (id, username, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', 'artist_' || substr(new.id::text, 1, 8)),
    coalesce(new.raw_user_meta_data ->> 'full_name', 'New Artist')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep likes_count in sync
create or replace function public.sync_likes_count()
returns trigger
security definer set search_path = public
language plpgsql
as $$
begin
  if (tg_op = 'INSERT') then
    update photos set likes_count = likes_count + 1 where id = new.photo_id;
  elsif (tg_op = 'DELETE') then
    update photos set likes_count = greatest(likes_count - 1, 0) where id = old.photo_id;
  end if;
  return null;
end;
$$;

drop trigger if exists likes_count_sync on photo_likes;
create trigger likes_count_sync
  after insert or delete on public.photo_likes
  for each row execute function public.sync_likes_count();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table profiles enable row level security;
alter table photos enable row level security;
alter table photo_likes enable row level security;
alter table collections enable row level security;
alter table collection_items enable row level security;

-- Admin login throttling is only accessible through server-side service-role RPCs.
create table if not exists public.admin_login_attempts (
  ip_hash text primary key check (ip_hash ~ '^[0-9a-f]{64}$'),
  attempts integer not null default 0 check (attempts >= 0),
  window_started_at timestamp with time zone not null default now()
);
create index if not exists admin_login_attempts_window_idx
  on public.admin_login_attempts (window_started_at);
alter table public.admin_login_attempts enable row level security;
revoke all on public.admin_login_attempts from public, anon, authenticated;

create or replace function public.consume_admin_login_attempt(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_attempts integer;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  delete from public.admin_login_attempts
  where window_started_at < now() - interval '1 day';

  insert into public.admin_login_attempts (ip_hash, attempts, window_started_at)
  values (p_ip_hash, 1, now())
  on conflict (ip_hash) do update
  set attempts = case
        when public.admin_login_attempts.window_started_at < now() - interval '15 minutes' then 1
        else public.admin_login_attempts.attempts + 1
      end,
      window_started_at = case
        when public.admin_login_attempts.window_started_at < now() - interval '15 minutes' then now()
        else public.admin_login_attempts.window_started_at
      end
  returning attempts into current_attempts;

  return current_attempts <= 5;
end;
$$;

create or replace function public.clear_admin_login_attempts(p_ip_hash text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  delete from public.admin_login_attempts where ip_hash = p_ip_hash;
$$;

revoke all on function public.consume_admin_login_attempt(text) from public, anon, authenticated;
revoke all on function public.clear_admin_login_attempts(text) from public, anon, authenticated;
grant execute on function public.consume_admin_login_attempt(text) to service_role;
grant execute on function public.clear_admin_login_attempts(text) to service_role;

-- Profiles: world-readable, self-writable
drop policy if exists "profiles are readable" on profiles;
create policy "profiles are readable" on profiles for select using (true);

drop policy if exists "users update own profile" on profiles;
create policy "users update own profile" on profiles for update using (auth.uid() = id);

drop policy if exists "users insert own profile" on profiles;
create policy "users insert own profile" on profiles for insert with check (auth.uid() = id);

-- Photos: visitors can read published metadata; writes only use the server key.
drop policy if exists "published photos are readable" on photos;
drop policy if exists "users insert own photos" on photos;
drop policy if exists "users update own photos" on photos;
drop policy if exists "users delete own photos" on photos;
create policy "published photos are readable" on photos for select using (published = true);
grant select on table public.photos to anon, authenticated;
grant select, insert, delete on table public.photos to service_role;

-- Likes: world-readable, self-managed
drop policy if exists "likes are readable" on photo_likes;
create policy "likes are readable" on photo_likes for select using (true);

drop policy if exists "users like their way" on photo_likes;
create policy "users like their way" on photo_likes for insert with check (auth.uid() = user_id);

drop policy if exists "users unlike their way" on photo_likes;
create policy "users unlike their way" on photo_likes for delete using (auth.uid() = user_id);

-- Collections: private by default; owner manages everything
drop policy if exists "own collections visible" on collections;
create policy "own collections visible" on collections for select using (is_private = false or auth.uid() = user_id);

drop policy if exists "users manage own collections" on collections;
create policy "users manage own collections" on collections for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "visible collection items readable" on collection_items;
create policy "visible collection items readable" on collection_items for select using (
  exists (
    select 1 from collections c
    where c.id = collection_id and (c.is_private = false or c.user_id = auth.uid())
  )
);

drop policy if exists "users manage own collection items" on collection_items;
create policy "users manage own collection items" on collection_items for all using (
  exists (select 1 from collections c where c.id = collection_id and c.user_id = auth.uid())
) with check (
  exists (select 1 from collections c where c.id = collection_id and c.user_id = auth.uid())
);

-- ---------------------------------------------------------------------------
-- Storage bucket — public image delivery, writes only through the server key.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "photos bucket public read" on storage.objects;
drop policy if exists "photos bucket authenticated upload" on storage.objects;
drop policy if exists "photos bucket owner delete" on storage.objects;
create policy "photos bucket public read" on storage.objects for select
  using (bucket_id = 'photos');
