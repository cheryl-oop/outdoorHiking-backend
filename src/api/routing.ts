import type { RouteGeometry } from "../types/Track";

type Point = { lat: number; lng: number };

// Free OSRM walking router from FOSSGIS (OpenStreetMap data, no API key)
const OSRM_FOOT_URL =
  "https://routing.openstreetmap.de/routed-foot/route/v1/foot";
const TIMEOUT_MS = 10000;

type OsrmResponse = {
  code?: string;
  routes?: { geometry?: { type?: string; coordinates?: unknown } }[];
};

// Get a walking path along real footpaths through the points, in order.
// Returns null when the service fails or finds no route.
export async function fetchWalkingRoute(
  points: Point[],
): Promise<RouteGeometry | null> {
  if (points.length < 2) return null;

  const coords = points.map((p) => `${p.lng},${p.lat}`).join(";");
  const url = `${OSRM_FOOT_URL}/${coords}?overview=full&geometries=geojson`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;

    const data = (await res.json()) as OsrmResponse;
    if (data.code !== "Ok" || !data.routes || data.routes.length === 0) {
      return null;
    }

    const geometry = data.routes[0].geometry;
    if (
      !geometry ||
      geometry.type !== "LineString" ||
      !Array.isArray(geometry.coordinates)
    ) {
      return null;
    }

    const coordinates = geometry.coordinates.filter(
      (c): c is [number, number] =>
        Array.isArray(c) &&
        c.length >= 2 &&
        typeof c[0] === "number" &&
        typeof c[1] === "number" &&
        Number.isFinite(c[0]) &&
        Number.isFinite(c[1]),
    );
    if (coordinates.length < 2) return null;

    return { type: "LineString", coordinates };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
