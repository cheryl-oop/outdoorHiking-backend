/** Coordinates are always [longitude, latitude] (GeoJSON / MapLibre order). */
export type LngLat = [number, number];

/** Image corners: top-left, top-right, bottom-right, bottom-left. */
export type Corners = [LngLat, LngLat, LngLat, LngLat];

/** GeoJSON Polygon with one closed outer ring. */
export type ZonePolygon = { type: "Polygon"; coordinates: LngLat[][] };

/**
 * A soundwork as the map page sees it. Its `lat`/`lng` point is the landmark:
 * the song is loudest there and can be heard within `radius_m`, even outside
 * the drawn `area`.
 */
export type Zone = {
  id: string;
  sound_number: number;
  title: string;
  lat: number;
  lng: number;
  radius_m: number;
  /** Drawn zone, or null when none has been drawn yet. */
  area: ZonePolygon | null;
  color: string;
  /** 1 = highest. When radii overlap in the app, the lowest number wins. */
  priority: number;
};

/** The fields the map page can change. */
export type ZoneInput = Pick<
  Zone,
  "lat" | "lng" | "radius_m" | "area" | "color"
>;

export type MapOverlay = {
  id: string;
  name: string;
  image_url: string;
  coordinates: Corners;
  opacity: number;
  is_active: boolean;
  created_at: string;
};
