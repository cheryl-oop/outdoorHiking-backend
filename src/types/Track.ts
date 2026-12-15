export type RouteGeometry = {
  type: "LineString";
  // GeoJSON order: [longitude, latitude]
  coordinates: [number, number][];
};

export type Track = {
  id: string;
  name: string;
  description: string | null;
  duration_min: number;
  distance: "short" | "medium" | "long";
  image_url: string | null;
  created_at: string;
  route_geometry: RouteGeometry | null;
};

export type SelectedTrack = {
  id: string;
  soundworkIds: string[];
  routeGeometry: RouteGeometry | null;
};
