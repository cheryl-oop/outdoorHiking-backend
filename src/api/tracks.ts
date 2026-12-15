import { supabase } from "../supabaseClient";
import { fetchWalkingRoute } from "./routing";
import type { RouteGeometry, Track } from "../types/Track";

export type TrackInput = Omit<Track, "id" | "created_at" | "route_geometry">;
export type TrackListItem = Track & { track_soundworks: { count: number }[] };
export type TrackWithSoundworks = Track & {
  soundworkIds: string[];
  soundworkCount: number;
};

type SoundworkPoint = { id: string; lat: number; lng: number };

// Walking path through the soundworks in track order.
// Returns null when routing fails, so the map can fall back to a straight line.
async function buildRouteGeometry(
  soundworkIds: string[],
): Promise<RouteGeometry | null> {
  if (soundworkIds.length < 2) return null;

  const { data, error } = await supabase
    .from("soundworks")
    .select("id, lat, lng")
    .in("id", soundworkIds);
  if (error) return null;

  const byId = new Map(
    (data as SoundworkPoint[]).map((s) => [s.id, s]),
  );
  const points = soundworkIds
    .map((id) => byId.get(id))
    .filter((s): s is SoundworkPoint => Boolean(s))
    .map((s) => ({ lat: s.lat, lng: s.lng }));

  return fetchWalkingRoute(points);
}

function trackSaveError(error: { message: string }): Error {
  if (error.message.includes("route_geometry")) {
    return new Error(
      "Missing column tracks.route_geometry in Supabase. Run: alter table tracks add column if not exists route_geometry jsonb;",
    );
  }
  return error as Error;
}

//get all tracks
export async function getTracks(): Promise<TrackListItem[]> {
  const { data, error } = await supabase
    .from("tracks")
    .select("*, track_soundworks(count)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as TrackListItem[];
}
// Get all tracks with their soundwork ids in track order
export async function getTracksWithSoundworks(): Promise<
  TrackWithSoundworks[]
> {
  const { data, error } = await supabase
    .from("tracks")
    .select("*, track_soundworks(soundwork_id, position)")
    .order("created_at", { ascending: false });
  if (error) throw error;

  const rows = data as (Track & {
    track_soundworks: { soundwork_id: string; position: number }[];
  })[];

  return rows.map(({ track_soundworks, ...track }) => {
    const soundworkIds = [...(track_soundworks ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((t) => t.soundwork_id);
    return { ...track, soundworkIds, soundworkCount: soundworkIds.length };
  });
}
//get one track
export async function getTrack(
  id: string,
): Promise<{ track: Track; soundworkIds: string[] }> {
  const { data, error } = await supabase
    .from("tracks")
    .select("*, track_soundworks(soundwork_id, position)")
    .eq("id", id)
    .single();
  if (error) throw error;

  const { track_soundworks, ...track } = data as Track & {
    track_soundworks: { soundwork_id: string; position: number }[];
  };
  const soundworkIds = [...track_soundworks]
    .sort((a, b) => a.position - b.position)
    .map((t) => t.soundwork_id);

  return { track, soundworkIds };
}
//delete track
export async function deleteTrack(id: string): Promise<void> {
  // track_soundworks rows are removed automatically (with delete cascade)
  const { data, error } = await supabase
    .from("tracks")
    .delete()
    .eq("id", id)
    .select();
  if (error) throw error;
  if (!data || data.length === 0)
    throw new Error("Nothing was deleted (check permissions).");
}
// Soundworks in tracks resetten and replacing with new soundtracks (for add and edit tracks!!!)
async function setTrackSoundworks(trackId: string, soundworkIds: string[]) {
  const { error: deleteError } = await supabase
    .from("track_soundworks")
    .delete()
    .eq("track_id", trackId);
  if (deleteError) throw deleteError;

  if (soundworkIds.length === 0) return;

  const rows = soundworkIds.map((soundwork_id, i) => ({
    track_id: trackId,
    soundwork_id,
    position: i + 1,
  }));
  const { error: insertError } = await supabase
    .from("track_soundworks")
    .insert(rows);
  if (insertError) throw insertError;
}

// edit track
export async function updateTrack(
  id: string,
  input: TrackInput,
  soundworkIds: string[],
): Promise<void> {
  const route_geometry = await buildRouteGeometry(soundworkIds);
  const { data, error } = await supabase
    .from("tracks")
    .update({ ...input, route_geometry })
    .eq("id", id)
    .select();
  if (error) throw trackSaveError(error);
  if (!data || data.length === 0)
    throw new Error("Nothing was updated (check permissions).");

  await setTrackSoundworks(id, soundworkIds);
}
// add track
export async function addTrack(
  input: TrackInput,
  soundworkIds: string[],
): Promise<void> {
  const route_geometry = await buildRouteGeometry(soundworkIds);
  const { data, error } = await supabase
    .from("tracks")
    .insert({ ...input, route_geometry })
    .select()
    .single();
  if (error) throw trackSaveError(error);

  await setTrackSoundworks(data.id, soundworkIds);
}
