# Outdoorhiking Admin (outdoorHiking-backend)

The admin website for the **Outdoorhiking** app ("Dashboard Park Den Brandt"). The team uses it to manage the **soundworks** (audio pieces at a location on the map) and the **tracks** (walking routes made of soundworks in a fixed order).

It is a React + Vite single-page app that talks directly to **Supabase** (database, auth and storage). The mobile app ([Outdoorhiking](https://github.com/OliviaZonnedda/Outdoorhiking)) reads the same data.

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Data model](#data-model)
- [Setup](#setup)
- [Running locally](#running-locally)
- [Scripts](#scripts)
- [Login](#login)
- [Deployment](#deployment)
- [How it connects to the app](#how-it-connects-to-the-app)
- [Troubleshooting](#troubleshooting)
- [Team and credits](#team-and-credits)

---

## Features

- **Login**: email and password with Supabase Auth. Every page except `/login` checks the session and sends you to the login page if you are not logged in. **Log out** is in the header.
- **Dashboard** (`/`): one table with all soundworks and one with all tracks, newest first.
- **Soundworks**
  - **Add** (`/soundworks/add`): number, title, artist, mp3 file, latitude, longitude, radius in metres (default 30) and an optional description.
  - The **mp3 is uploaded** to Supabase Storage, and its **duration is read automatically** from the file.
  - **Edit** (`/soundworks/:id/edit`): change any field. You can listen to the current audio and optionally upload a new mp3. The old file is then deleted from storage.
  - **Delete**: after a confirmation, removes the soundwork and its mp3 file.
  - If saving fails after an upload, the new file is removed again, so no orphan files are left behind.
- **Tracks**
  - **Add** (`/tracks/new`) and **edit** (`/tracks/:id/edit`): name, description, duration in minutes and distance (`short`, `medium`, `long`).
  - Pick soundworks for the track, **put them in order** with ↑ / ↓, or remove them. The form shows the total audio length.
  - The dashboard shows how many soundworks each track has.
  - **Delete** a track after a confirmation.
- **Map** (`/map`, link in the header). Needs the SQL in [`supabase/`](supabase/README.md) first.
  - **Zones**: every soundwork in priority order. Click one (in the list or on the map) to **draw its zone**: click the corners on the map, then **Finish shape**. Drag corners or the red **landmark** (the soundwork's lat/lng) to adjust. You can also set the zone **colour** and the **radius** (dashed circle). The radius may reach outside the zone.
  - **Priority**: drag soundworks by the ⠿ handle. When the radii of two soundworks overlap, the one higher in the list plays in the app.
  - Zones **can't overlap**: the database refuses it and the page shows which zone is in the way. Shared edges are fine.
  - **Map image**: upload the illustrated park map (PNG, JPG or WebP, max 20 MB), drag its **TL / TR / BR / BL** corners onto matching real-world points (or type the coordinates), set the opacity and make it **active**. The app shows the active image under the zones.

## Tech stack

Versions come from `package.json`.

| Part | Package | Version |
| --- | --- | --- |
| UI | React (`react`, `react-dom`) | ^19.3.1 |
| Build tool | Vite (`vite`) | ^8.3.6 |
| Vite plugin | `@vitejs/plugin-react` | ^6.1.2 |
| Routing | React Router (`react-router`) | ^7.18.6 |
| Backend | Supabase (`@supabase/supabase-js`) | ^2.119.2 |
| Language | TypeScript | ~6.0.3 |
| Linting | ESLint (`eslint`) | ^10.14.0 |
| Linting | `typescript-eslint` | ^8.72.1 |
| Map | MapLibre GL JS (`maplibre-gl`) | ^6.20.0 |

## Project structure

```text
outdoorHiking-backend/
├── .github/workflows/main.yml   # deploy to GitHub Pages
├── public/                      # static files (favicon, icons)
├── src/
│   ├── api/                     # all Supabase calls
│   │   ├── soundworks.ts        # get / add / update / delete soundworks
│   │   ├── tracks.ts            # get / add / update / delete tracks + their soundworks
│   │   ├── storage.ts           # mp3 validation, duration, upload / delete in bucket "audio"
│   │   ├── zones.ts             # zone fields of soundworks, save zone, reorder priority
│   │   └── overlays.ts          # map images: upload to bucket "maps", corners, activate, delete
│   ├── componenten/             # reusable components
│   │   ├── Forms/               # SoundworkForm, TrackForm
│   │   ├── Layout/              # Header (title, Dashboard/Map links, log out)
│   │   ├── Map/                 # ZonesPanel, ZoneEditor, OverlaysPanel, MapPage.css
│   │   ├── Soundwork/           # SoundworksTable
│   │   └── Track/               # TracksTable
│   ├── map/                     # reusable MapLibre building blocks (see "Map code" below)
│   ├── pages/                   # Login, Homepage, MapPage, AddSoundwork, EditSoundwork, AddTrack, EditTrack
│   ├── router/router.tsx        # routes + login check (requireLogin)
│   ├── styles/                  # page styles
│   ├── types/                   # Soundwork, Track, Zone and MapOverlay types
│   ├── supabaseClient.ts        # Supabase client (reads the .env values)
│   ├── App.tsx
│   └── main.tsx
├── scripts/copy-maplibre-worker.mjs  # runs before dev/build (see "Map code")
├── supabase/                    # SQL to run in the Supabase dashboard
├── index.html
├── vite.config.ts               # base: "/outdoorHiking-backend/"
└── package.json
```

## Data model

The tables below come from `src/types` and `src/api`. The database itself is managed in the Supabase dashboard.

### `soundworks`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | string (uuid) | Set by Supabase |
| `sound_number` | number | Number shown on the map pin |
| `title` | string | Required |
| `artist` | string \| null | Optional |
| `audio_url` | string | Public URL of the mp3 in the `audio` bucket |
| `duration_s` | number | Length in seconds, read from the mp3 |
| `lat` | number | Latitude of the centre |
| `lng` | number | Longitude of the centre |
| `radius_m` | number | Radius in metres where the soundwork can be heard (default 30 in the form) |
| `description` | string \| null | Optional |
| `image_url` | string \| null | Not editable in the admin yet (an existing value is kept) |
| `created_at` | string (timestamp) | Set by Supabase |
| `area` | GeoJSON Polygon \| null | The zone drawn on the Map page; `null` = no zone yet. Zones can't overlap (trigger `soundworks_check_area`) |
| `color` | string `#rrggbb` | Zone colour (default `#3b82f6`) |
| `priority` | number | 1 = highest. New soundworks go to the bottom. Change it with `reorder_soundworks(ids)` |

`lat`/`lng` is the **landmark**: the music is loudest there and can be heard within `radius_m`.

### `tracks`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | string (uuid) | Set by Supabase |
| `name` | string | Required |
| `description` | string \| null | Optional |
| `duration_min` | number | Walking time in minutes |
| `distance` | `"short"` \| `"medium"` \| `"long"` | |
| `image_url` | string \| null | Not editable in the admin yet (an existing value is kept) |
| `created_at` | string (timestamp) | Set by Supabase |

### `track_soundworks` (link table)

| Column | Type | Notes |
| --- | --- | --- |
| `track_id` | string | → `tracks.id` |
| `soundwork_id` | string | → `soundworks.id` |
| `position` | number | Order in the track, starting at 1 |

When a track is saved, its rows in `track_soundworks` are deleted and inserted again in the new order. When a track is deleted, its rows are removed by `ON DELETE CASCADE`.

### `map_overlays`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | string (uuid) | Set by Supabase |
| `name` | string | |
| `image_url` | string | Public URL in the `maps` bucket |
| `coordinates` | `[lng, lat]` × 4 | Top-left, top-right, bottom-right, bottom-left |
| `opacity` | number 0–1 | |
| `is_active` | boolean | At most one is active. Switch with `activate_map_overlay(id)` |
| `created_at` | string (timestamp) | Set by Supabase |

### Storage bucket `maps`

PNG, JPG or WebP, max 20 MB, random file names. The file is deleted with its map image.

### Storage bucket `audio`

- **Only `.mp3` files** (`audio/mpeg`) are accepted.
- **Maximum size: 20 MB** (`MAX_MB` in `src/api/storage.ts`).
- Files get a random name (`<uuid>.mp3`). The soundwork stores the file's public URL.
- The file is deleted when its soundwork is deleted or gets a new mp3.

## Setup

**Requirements:** [Node.js](https://nodejs.org/) (LTS; the deploy workflow uses Node 22), npm and Git.

1. **Clone the repository**

   ```bash
   git clone https://github.com/cheryl-oop/outdoorHiking-backend.git
   cd outdoorHiking-backend
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Create a `.env` file** in the project root:

   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_KEY=your-publishable-key
   ```

   Ask the team for the real values. Use the **publishable (anon) key** only, never the service role / secret key: everything with a `VITE_` prefix ends up in the browser. **Never commit `.env`.**

## Running locally

```bash
npm run dev
```

`vite.config.ts` sets `base: "/outdoorHiking-backend/"` (needed for GitHub Pages), so the local URL is:

**http://localhost:5173/outdoorHiking-backend/**

`http://localhost:5173/` on its own does not show the app.

## Scripts

| Script | Command | What it does |
| --- | --- | --- |
| `npm run dev` | `vite` | Starts the dev server with hot reload |
| `npm run build` | `tsc -b && vite build` | Type-checks and builds to `dist/` |
| `npm run lint` | `eslint .` | Runs ESLint |
| `npm run preview` | `vite preview` | Serves the built `dist/` folder locally |

## Login

You need an account in **Supabase Auth** (email + password) for the project. There is no sign-up page: **ask the team** to create a user for you in the Supabase dashboard (Authentication → Users).

What you are allowed to read and write is decided by the Row Level Security policies in Supabase. Errors like "Nothing was updated (check permissions)" usually mean that a policy blocks the action.

## Deployment

The site is deployed to **GitHub Pages** by GitHub Actions (`.github/workflows/main.yml`):

- **When:** on every push to `main`, or manually (Actions → "Deploy to GitHub Pages" → Run workflow).
- **Build:** Node 22, `npm ci`, `npm run build`, then the `dist/` folder is published.
- **Secrets:** the build reads the repository secrets **`VITE_SUPABASE_URL`** and **`VITE_SUPABASE_KEY`** (Settings → Secrets and variables → Actions).
- **URL:** `https://<github-user>.github.io/outdoorHiking-backend/`

Because pushing to `main` deploys straight away, work on a feature branch and merge through a Pull Request.

## Map code

`src/map/` holds small, reusable MapLibre building blocks:

| File | What's in it |
| --- | --- |
| `config.ts` | Base style (OpenFreeMap Liberty, same as the app) and start position (Park Den Brandt) |
| `MapContext.tsx` | `MapProvider`, `MapCanvas` (the map element) and `useMap()` (the loaded map, or null) |
| `hooks.ts` | `useGeoJsonLayers(sourceId, data, layers)`, `useImageOverlay(id, image)`, `useMapClick(handler)`, `useLayerHover(layerId, onHover)`, `useDraggableMarkers(points, onDrag, options)` |
| `zoneLayers.ts` | Colours, `zoneFeatures()` (area + radius circle + landmark as GeoJSON) and `zoneLayerSpecs()` |
| `layers.tsx` | `ZonesLayer` (all soundworks on the map) and `OverlayImage` |
| `geo.ts` | Geometry without libraries: `destination`, `circleRing`, `pointInRing`, `clipLineToRing`, `bounds`, `cornersInView`, GeoJSON builders |

Coordinates are always `[lng, lat]`.

**Worker file:** MapLibre v6 loads its web worker from next to its own file, which Vite moves. `scripts/copy-maplibre-worker.mjs` copies it into `public/` before `npm run dev` and `npm run build` (`predev` / `prebuild`), and `MapContext.tsx` points MapLibre to it. The copy is git-ignored.

**First load in dev:** React `StrictMode` mounts the map twice in development, so the very first map load can take a few seconds. Production builds aren't affected.

## How it connects to the app

```text
  Admin website (this repo)          Supabase                       Mobile app
  ─────────────────────────          ────────                       ──────────
  login (Supabase Auth)   ───────►   Auth
  add / edit / delete     ───────►   tables: soundworks,   ◄──────  reads soundworks
  soundworks and tracks              tracks,                        (id, title, sound_number,
  upload mp3              ───────►   track_soundworks               lat, lng, radius_m, audio_url,
  zones, priority, map image ─────►  map_overlays          ◄──────   area, color, priority)
                                     Storage "audio", "maps" ◄────  streams mp3s, loads the map image
```

- Both projects use the **same Supabase project**.
- The **admin writes** (logged in). The **app only reads**, with the publishable key and without login.
- A change in the admin (new soundwork, other radius, new mp3) shows up in the app the next time the map loads.

## Troubleshooting

| Problem | Solution |
| --- | --- |
| Blank page at `http://localhost:5173/` | Open `http://localhost:5173/outdoorHiking-backend/` (see `base` in `vite.config.ts`). |
| Error `supabaseUrl is required` / nothing loads | `.env` is missing, in the wrong folder or has wrong names. Use `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`, and restart `npm run dev` after changing `.env`. |
| Login fails with "Invalid login credentials" | The user doesn't exist in Supabase Auth or the password is wrong. Ask the team. |
| "Nothing was updated / deleted (check permissions)" | You are not logged in, or a Row Level Security policy blocks the action. |
| "Only .mp3 files are allowed." / "File is too large (max 20 MB)." | Upload a real mp3 file under 20 MB. |
| "Could not read the audio file." | The mp3 is damaged or the browser can't read it. Export it again. |
| 404 after refreshing a page on GitHub Pages | GitHub Pages doesn't know the app's routes. Go back to the main URL `/outdoorHiking-backend/` and navigate from there. |
| Map page: "column soundworks.area does not exist" / "relation map_overlays does not exist" | The SQL in `supabase/migrations/` hasn't been run yet. See [`supabase/README.md`](supabase/README.md). |
| Map page: "Zone overlaps the zone of …" | Zones may touch but not overlap. Move the corners away from the other zone. |
| Map stays grey | Check the browser console. The worker file is copied by `npm run dev`/`build`; if you start Vite another way, run `node scripts/copy-maplibre-worker.mjs` first. |
| Deployed site can't connect to Supabase | Check the repository secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`, then run the workflow again. |

## Team and credits

| Name | Role |
| --- | --- |
| _[Name]_ | _[Role]_ |
| _[Name]_ | _[Role]_ |
| _[Name]_ | _[Role]_ |

- Built with [React](https://react.dev), [Vite](https://vite.dev) and [Supabase](https://supabase.com/).
