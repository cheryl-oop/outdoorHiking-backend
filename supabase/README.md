# Supabase SQL

The database schema lives in the Supabase dashboard. This folder holds the changes to apply there, in order.

## Apply a migration (once per project)

1. Open the Supabase dashboard → **SQL Editor** → **New query**.
2. Paste the whole file and click **Run**.
3. Run each file in `migrations/` once, in number order. Never edit a file that was already run: add a new numbered file instead.

| File | What it adds | Needed by |
| --- | --- | --- |
| `migrations/001_follie_zones.sql` | `soundworks.area / color / priority`, overlap check, `reorder_soundworks()`, table `map_overlays`, `activate_map_overlay()`, bucket `maps` | Admin **Map** page, app zones + map image + priority |

`001` is safe on the live project: it only adds things. Existing soundworks keep working and get a priority in `sound_number` order. It enables the `postgis` extension (it's built in on every Supabase project) for the overlap check.

**Run it before** deploying the admin or app code that uses it. The app keeps working without it (it just shows no zones), but the admin **Map** page needs it.

## Test project only

`test-project-base-schema.sql` rebuilds the existing Outdoorhiking tables (as read from the admin and app code) on an **empty** project, so the migrations can be tried without touching real data. **Never run it on the real project.** Order: base schema first, then `migrations/*.sql`.
