-- Follie zones + client map image.
-- Run once in the Supabase SQL editor (Dashboard → SQL → New query).
-- Safe for existing data: every new column is optional or has a default.
--
-- What it adds
--   soundworks.area      GeoJSON Polygon drawn around the soundwork (optional)
--   soundworks.color     zone colour '#rrggbb'
--   soundworks.priority  1 = highest; wins when the radii of soundworks overlap
--   map_overlays         the client's map image, stretched over 4 corners
--   bucket "maps"        storage for those images
--   reorder_soundworks() saves a new priority order in one transaction
--   activate_map_overlay() switches the active map image in one transaction
-- and a trigger that refuses zones overlapping each other (shared edges are fine).

create extension if not exists postgis with schema extensions;

-- 1. Zone columns ------------------------------------------------------------

alter table public.soundworks
  add column if not exists area jsonb,
  add column if not exists color text not null default '#3b82f6',
  add column if not exists priority integer;

alter table public.soundworks
  add constraint soundworks_color_hex check (color ~ '^#[0-9a-fA-F]{6}$'),
  add constraint soundworks_area_polygon check (area is null or area ->> 'type' = 'Polygon');

-- Give existing soundworks a priority in their current number order.
update public.soundworks s
set priority = ranked.n
from (select id, row_number() over (order by sound_number, created_at) as n from public.soundworks) ranked
where s.id = ranked.id and s.priority is null;

-- New soundworks go to the bottom of the list (lowest priority).
create or replace function public.soundworks_default_priority() returns trigger
language plpgsql as $$
begin
  if new.priority is null then
    select coalesce(max(priority), 0) + 1 into new.priority from public.soundworks;
  end if;
  return new;
end $$;

create trigger soundworks_default_priority
  before insert on public.soundworks
  for each row execute function public.soundworks_default_priority();

alter table public.soundworks alter column priority set not null;

-- 2. Zones may not overlap ---------------------------------------------------

create or replace function public.soundworks_check_area() returns trigger
language plpgsql set search_path = public, extensions as $$
declare
  geom geometry;
  clash text;
begin
  if new.area is null then
    return new;
  end if;

  geom := ST_SetSRID(ST_GeomFromGeoJSON(new.area::text), 4326);
  if not ST_IsValid(geom) then
    raise exception 'Zone shape crosses itself' using errcode = '22023', hint = 'INVALID_ZONE';
  end if;

  -- Interiors overlap ('2' = 2D intersection); touching edges is allowed.
  select title into clash
  from public.soundworks
  where id <> new.id
    and area is not null
    and ST_Relate(geom, ST_SetSRID(ST_GeomFromGeoJSON(area::text), 4326), '2********')
  limit 1;

  if clash is not null then
    raise exception 'Zone overlaps the zone of "%"', clash using errcode = '23P01', hint = 'ZONE_OVERLAP';
  end if;
  return new;
end $$;

create trigger soundworks_check_area
  before insert or update of area on public.soundworks
  for each row execute function public.soundworks_check_area();

-- 3. Save a new priority order -----------------------------------------------

-- ids: every soundwork id exactly once, highest priority first.
create or replace function public.reorder_soundworks(ids uuid[]) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if (select count(*) from public.soundworks) <> cardinality(ids)
     or exists (select 1 from public.soundworks where not (id = any (ids))) then
    raise exception 'List every soundwork exactly once' using errcode = '22023';
  end if;

  update public.soundworks s
  set priority = o.n
  from unnest(ids) with ordinality as o(id, n)
  where s.id = o.id;
end $$;

revoke execute on function public.reorder_soundworks(uuid[]) from anon, public;
grant execute on function public.reorder_soundworks(uuid[]) to authenticated;

-- 4. Client map image ----------------------------------------------------------

create table public.map_overlays (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  image_url text not null,
  -- 4 × [lng, lat]: top-left, top-right, bottom-right, bottom-left
  coordinates jsonb not null check (jsonb_typeof(coordinates) = 'array' and jsonb_array_length(coordinates) = 4),
  opacity real not null default 1 check (opacity between 0 and 1),
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

-- At most one active map image.
create unique index map_overlays_one_active on public.map_overlays (is_active) where is_active;

alter table public.map_overlays enable row level security;
create policy "public read" on public.map_overlays for select using (true);
create policy "admin write" on public.map_overlays for all to authenticated using (true) with check (true);

-- Make one map image the active one (or none with null), in one transaction.
create or replace function public.activate_map_overlay(overlay_id uuid) returns void
language plpgsql security invoker set search_path = public as $$
begin
  update public.map_overlays set is_active = false where is_active and id is distinct from overlay_id;
  if overlay_id is not null then
    update public.map_overlays set is_active = true where id = overlay_id;
  end if;
end $$;

revoke execute on function public.activate_map_overlay(uuid) from anon, public;
grant execute on function public.activate_map_overlay(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('maps', 'maps', true, 20971520, array['image/png', 'image/jpeg', 'image/webp']);

create policy "admin upload maps" on storage.objects for insert to authenticated with check (bucket_id = 'maps');
create policy "admin update maps" on storage.objects for update to authenticated using (bucket_id = 'maps');
create policy "admin delete maps" on storage.objects for delete to authenticated using (bucket_id = 'maps');
