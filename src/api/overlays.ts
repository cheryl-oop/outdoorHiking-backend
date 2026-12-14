import { supabase } from "../supabaseClient";
import type { Corners, MapOverlay } from "../types/Zone";

const BUCKET = "maps";
export const MAX_IMAGE_MB = 20;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

// Validate map image files
export function validateImage(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type))
    return "Only PNG, JPG or WebP images are allowed.";
  if (file.size > MAX_IMAGE_MB * 1024 * 1024)
    return `File is too large (max ${MAX_IMAGE_MB} MB).`;
  return null;
}

// Gets all map images, newest first
export async function getOverlays(): Promise<MapOverlay[]> {
  const { data, error } = await supabase
    .from("map_overlays")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as MapOverlay[];
}

export type OverlayInput = {
  name: string;
  coordinates: Corners;
  opacity: number;
};

// Uploads the image and saves it; makes it the active one when `activate` is true
export async function addOverlay(
  file: File,
  input: OverlayInput,
  activate: boolean,
): Promise<void> {
  const problem = validateImage(file);
  if (problem) throw new Error(problem);

  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type });
  if (uploadError) throw uploadError;
  const image_url = supabase.storage.from(BUCKET).getPublicUrl(path)
    .data.publicUrl;

  const { data, error } = await supabase
    .from("map_overlays")
    .insert({ ...input, image_url })
    .select()
    .single();
  if (error) {
    // saving failed: don't leave the uploaded file orphaned
    await supabase.storage.from(BUCKET).remove([path]);
    throw error;
  }
  if (activate) await activateOverlay(data.id);
}

// Changes name, corners or opacity
export async function updateOverlay(
  id: string,
  input: OverlayInput,
): Promise<void> {
  const { data, error } = await supabase
    .from("map_overlays")
    .update(input)
    .eq("id", id)
    .select();
  if (error) throw error;
  if (!data || data.length === 0)
    throw new Error("Nothing was updated (check permissions).");
}

// Shows this image in the app (and hides the others); null hides all of them
export async function activateOverlay(id: string | null): Promise<void> {
  const { error } = await supabase.rpc("activate_map_overlay", {
    overlay_id: id,
  });
  if (error) throw error;
}

// Deletes the image row and its file
export async function deleteOverlay(overlay: MapOverlay): Promise<void> {
  const { error } = await supabase
    .from("map_overlays")
    .delete()
    .eq("id", overlay.id);
  if (error) throw error;
  const path = overlay.image_url.split(`/${BUCKET}/`)[1];
  if (path) await supabase.storage.from(BUCKET).remove([path]);
}
