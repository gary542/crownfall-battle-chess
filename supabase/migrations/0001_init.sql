-- Crownfall: Battle Chess — Initial Supabase Schema (1P vs Computer + Profile & Match History)
-- Designed to cleanly expand to online PvP & invites in V2 without breaking migrations.

create extension if not exists "pgcrypto";

-- 1. Warlord Profiles (auto-created on Supabase Email Sign-Up)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  username text unique not null,
  display_name text not null,
  preferred_arena text not null default 'obsidian_forge',
  cinematics_mode text not null default 'all',
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0,
  highest_tier_beaten integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Saved Battles / Match History
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null default 'vs_ai' check (mode in ('vs_ai', 'local_pvp')),
  player_color text not null default 'w' check (player_color in ('w', 'b')),
  ai_tier integer not null default 2 check (ai_tier between 1 and 4),
  arena_id text not null default 'obsidian_forge',
  status text not null default 'active' check (status in ('active', 'completed', 'abandoned')),
  result text check (result in ('player_win', 'ai_win', 'draw')),
  termination text,
  fen text not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  pgn text not null default '',
  move_count integer not null default 0,
  captures_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_matches_player_updated on public.matches(player_id, updated_at desc);

-- Updated-at trigger
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_matches_updated_at on public.matches;
create trigger trg_matches_updated_at
  before update on public.matches
  for each row execute function public.handle_updated_at();

-- Auto-create profile when a new user signs up with email
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_name text;
  final_username text;
begin
  base_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    split_part(new.email, '@', 1)
  );
  base_name := regexp_replace(lower(base_name), '[^a-z0-9_]', '', 'g');
  if length(base_name) < 2 then
    base_name := 'warlord';
  end if;
  final_username := left(base_name, 18) || '_' || left(replace(new.id::text, '-', ''), 4);

  insert into public.profiles (id, email, username, display_name)
  values (
    new.id,
    coalesce(new.email, ''),
    final_username,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), initcap(base_name))
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row-Level Security
alter table public.profiles enable row level security;
alter table public.matches enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can view own matches" on public.matches;
create policy "Users can view own matches"
  on public.matches for select
  using (auth.uid() = player_id);

drop policy if exists "Users can create own matches" on public.matches;
create policy "Users can create own matches"
  on public.matches for insert
  with check (auth.uid() = player_id);

drop policy if exists "Users can update own matches" on public.matches;
create policy "Users can update own matches"
  on public.matches for update
  using (auth.uid() = player_id)
  with check (auth.uid() = player_id);

drop policy if exists "Users can delete own matches" on public.matches;
create policy "Users can delete own matches"
  on public.matches for delete
  using (auth.uid() = player_id);
