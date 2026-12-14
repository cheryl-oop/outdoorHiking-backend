import { supabase } from "../supabaseClient";
import type { Zone, ZoneInput } from "../types/Zone";

const ZONE_COLUMNS =
  "id, sound_number, title, lat, lng, radius_m, area, color, priority";

// Gets every soundwork with its zone fields, highest priority first
export async function getZones(): Promise<Zone[]> {
  const { data, error } = await supabase
    .from("soundworks")
    .select(ZONE_COLUMNS)
    .order("priority", { ascending: true });
  if (error) throw error;
  return data as Zone[];
}

// Saves the zone, landmark, radius and colour of one soundwork
// (the database refuses zones that overlap another zone)
export async function updateZone(id: string, input: ZoneInput): Promise<Zone> {
  const { data, error } = await supabase
    .from("soundworks")
    .update(input)
    .eq("id", id)
    .select(ZONE_COLUMNS);
  if (error) throw error;
  if (!data || data.length === 0)
    throw new Error("Nothing was updated (check permissions).");
  return data[0] as Zone;
}

// Saves a new priority order: every soundwork id once, highest priority first
export async function reorderZones(ids: string[]): Promise<void> {
  const { error } = await supabase.rpc("reorder_soundworks", { ids });
  if (error) throw error;
}

// Supabase errors are plain objects with a message, not always Error instances
export function errorText(err: unknown): string {
  if (err && typeof err === "object" && "message" in err)
    return String((err as { message: unknown }).message);
  return "Something went wrong";
}
