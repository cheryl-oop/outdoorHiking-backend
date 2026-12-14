-- ONLY FOR A FRESH TEST PROJECT. Do not run this on the real Outdoorhiking project.
--
-- Rebuilds the existing Outdoorhiking schema (as read from the admin and app
-- code) so the Follie migrations can be tried on an empty Supabase project
-- without touching real data. Run this first, then supabase/migrations/*.sql.

create table public.soundworks (
  id uuid primary key default gen_random_uuid(),
  sound_number integer not null,
  title text not null,
  artist text,
  audio_url text not null,
  duration_s integer not null default 0,
  lat double precision not null,
  lng double precision not null,
  radius_m double precision not null default 30,
  description text,
  image_url text,
  created_at timestamptz not null default now()
);

create table public.tracks (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  duration_min integer not null default 0,
  distance text not null check (distance in ('short', 'medium', 'long')),
  image_url text,
  created_at timestamptz not null default now()
);

create table public.track_soundworks (
  track_id uuid not null references public.tracks (id) on delete cascade,
  soundwork_id uuid not null references public.soundworks (id) on delete cascade,
  position integer not null,
  primary key (track_id, soundwork_id)
);

create table public.track_sessions (
  id text primary key,
  track_id uuid references public.tracks (id) on delete set null,
  track_name text,
  started_at timestamptz,
  finished_at timestamptz,
  duration_s integer,
  distance_m integer,
  soundwork_count integer
);

create table public.track_session_soundworks (
  session_id text not null references public.track_sessions (id) on delete cascade,
  soundwork_id uuid,
  soundwork_number integer,
  seen_order integer
);

-- Row Level Security: anyone may read the map data, logged-in admins may write.
alter table public.soundworks enable row level security;
alter table public.tracks enable row level security;
alter table public.track_soundworks enable row level security;
alter table public.track_sessions enable row level security;
alter table public.track_session_soundworks enable row level security;

create policy "public read" on public.soundworks for select using (true);
create policy "public read" on public.tracks for select using (true);
create policy "public read" on public.track_soundworks for select using (true);
create policy "admin write" on public.soundworks for all to authenticated using (true) with check (true);
create policy "admin write" on public.tracks for all to authenticated using (true) with check (true);
create policy "admin write" on public.track_soundworks for all to authenticated using (true) with check (true);
create policy "app insert" on public.track_sessions for insert with check (true);
create policy "app insert" on public.track_session_soundworks for insert with check (true);

-- Public bucket for the mp3 files.
insert into storage.buckets (id, name, public) values ('audio', 'audio', true);
create policy "admin upload audio" on storage.objects for insert to authenticated with check (bucket_id = 'audio');
create policy "admin update audio" on storage.objects for update to authenticated using (bucket_id = 'audio');
create policy "admin delete audio" on storage.objects for delete to authenticated using (bucket_id = 'audio');
