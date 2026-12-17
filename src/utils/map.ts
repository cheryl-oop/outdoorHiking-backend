import * as L from "leaflet";
import type { Soundwork } from "../types/Soundwork";
import type { RouteGeometry } from "../types/Track";

// Park Den Brandt, Antwerp (Wilrijk)
export const PARK_CENTER: L.LatLngTuple = [51.18174, 4.40356];
// Park area with a small margin around it
export const PARK_BOUNDS = L.latLngBounds([51.172, 4.386], [51.192, 4.423]);
export const MIN_ZOOM = 15;
export const MAX_ZOOM = 19;

// Test location: Erasmushogeschool Brussel, campus Kaai (Nijverheidskaai 170)
export const SCHOOL_CENTER: L.LatLngTuple = [50.8411, 4.3238];
export const SCHOOL_ZOOM = 17;

// Move the map to the school for testing, or back to the park
export function moveToSchool(map: L.Map, toSchool: boolean) {
  if (toSchool) {
    map.options.maxBounds = undefined;
    map.flyTo(SCHOOL_CENTER, SCHOOL_ZOOM, { duration: 0.6 });
  } else {
    map.options.maxBounds = PARK_BOUNDS;
    map.setMaxBounds(PARK_BOUNDS);
    map.flyTo(PARK_CENTER, 16, { duration: 0.6 });
  }
}

// Map focused on the park, with OpenStreetMap tiles and zoom buttons
export function createParkMap(
  container: HTMLElement,
  options: { scrollWheelZoom?: boolean } = {},
): L.Map {
  const map = L.map(container, {
    center: PARK_CENTER,
    zoom: 16,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    maxBounds: PARK_BOUNDS,
    maxBoundsViscosity: 1.0,
    zoomControl: false,
    scrollWheelZoom: options.scrollWheelZoom ?? true,
  });

  L.control.zoom({ position: "topright" }).addTo(map);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: MAX_ZOOM,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);

  return map;
}

// Saved walking path as Leaflet points (GeoJSON is [lng, lat])
export function routePoints(geometry: RouteGeometry | null): L.LatLngTuple[] {
  if (
    !geometry ||
    geometry.type !== "LineString" ||
    !Array.isArray(geometry.coordinates)
  ) {
    return [];
  }
  const points: L.LatLngTuple[] = [];
  for (const coord of geometry.coordinates) {
    if (!Array.isArray(coord) || coord.length < 2) continue;
    const [lng, lat] = coord;
    if (
      typeof lat !== "number" ||
      typeof lng !== "number" ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      continue;
    }
    points.push([lat, lng]);
  }
  return points.length >= 2 ? points : [];
}

// Straight fallback line through the soundworks in the given order
export function straightPoints(
  soundworkIds: string[],
  soundworks: Soundwork[],
): L.LatLngTuple[] {
  const byId = new Map(soundworks.map((sw) => [sw.id, sw]));
  return soundworkIds
    .map((id) => byId.get(id))
    .filter((sw): sw is Soundwork => Boolean(sw))
    .map((sw) => [sw.lat, sw.lng] as L.LatLngTuple);
}
