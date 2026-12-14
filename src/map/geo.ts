import type {
  Feature,
  FeatureCollection,
  GeoJsonProperties,
  Geometry,
} from "geojson";
import type { Map as MapLibreMap } from "maplibre-gl";
import type { Corners, LngLat } from "../types/Zone";

/** Small geometry helpers. All coordinates are [lng, lat]. */

const EARTH_RADIUS_M = 6371008.8;
const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** The point `distanceM` meters from `origin` in direction `bearingDeg` (0 = north). */
export function destination(
  [lng, lat]: LngLat,
  distanceM: number,
  bearingDeg: number,
): LngLat {
  const d = distanceM / EARTH_RADIUS_M;
  const b = toRad(bearingDeg);
  const lat1 = toRad(lat);
  const lng1 = toRad(lng);
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b),
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(b) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
    );
  return [toDeg(lng2), toDeg(lat2)];
}

/** Closed ring approximating a circle of `radiusM` meters around `center`. */
export function circleRing(
  center: LngLat,
  radiusM: number,
  steps = 64,
): LngLat[] {
  const ring: LngLat[] = [];
  for (let i = 0; i < steps; i++)
    ring.push(destination(center, radiusM, (i * 360) / steps));
  ring.push(ring[0]);
  return ring;
}

/** Returns the ring with its first point repeated at the end. */
export const closeRing = (points: LngLat[]): LngLat[] =>
  points.length ? [...points, points[0]] : [];

/** True if `point` lies inside the (simple) polygon ring. Ray-casting test. */
export function pointInRing([x, y]: LngLat, ring: LngLat[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

/** Intersection of segments a→b and c→d as a fraction t along a→b, or null. */
function segmentHit(a: LngLat, b: LngLat, c: LngLat, d: LngLat): number | null {
  const rx = b[0] - a[0];
  const ry = b[1] - a[1];
  const sx = d[0] - c[0];
  const sy = d[1] - c[1];
  const denom = rx * sy - ry * sx;
  if (denom === 0) return null; // parallel
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / denom;
  const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

/** Point where segment a→b first crosses the ring's edge (falls back to `b`). */
function crossing(a: LngLat, b: LngLat, ring: LngLat[]): LngLat {
  let best: number | null = null;
  for (let i = 0; i < ring.length - 1; i++) {
    const t = segmentHit(a, b, ring[i], ring[i + 1]);
    if (t !== null && (best === null || t < best)) best = t;
  }
  const t = best ?? 1;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/**
 * Keeps only the parts of a line that lie inside a closed polygon ring.
 * Returns separate pieces (for a MultiLineString). Closed lines (like circles)
 * that start and end inside are joined back into one piece.
 */
export function clipLineToRing(line: LngLat[], ring: LngLat[]): LngLat[][] {
  const pieces: LngLat[][] = [];
  let current: LngLat[] | null = null;

  line.forEach((point, i) => {
    const inside = pointInRing(point, ring);
    if (i > 0) {
      const prev = line[i - 1];
      const prevInside = pointInRing(prev, ring);
      if (inside && !prevInside) current = [crossing(prev, point, ring)];
      if (!inside && prevInside && current) {
        current.push(crossing(prev, point, ring));
        pieces.push(current);
        current = null;
      }
    }
    if (inside) (current ??= []).push(point);
  });
  if (current) pieces.push(current);

  const first = line[0];
  const last = line[line.length - 1];
  const closed = first && last && first[0] === last[0] && first[1] === last[1];
  if (closed && pieces.length > 1 && pointInRing(first, ring)) {
    const tail = pieces.pop()!;
    pieces[0] = [...tail, ...pieces[0].slice(1)];
  }
  return pieces.filter((p) => p.length >= 2);
}

/** Average of a ring's corners (closing point ignored). Good enough for label placement. */
export function centroid(ring: LngLat[]): LngLat {
  const pts =
    ring.length > 1 &&
    ring[0][0] === ring.at(-1)![0] &&
    ring[0][1] === ring.at(-1)![1]
      ? ring.slice(0, -1)
      : ring;
  const sum = pts.reduce<LngLat>(
    (acc, p) => [acc[0] + p[0], acc[1] + p[1]],
    [0, 0],
  );
  return [sum[0] / pts.length, sum[1] / pts.length];
}

/** [[minLng, minLat], [maxLng, maxLat]] of a list of points. */
export function bounds(points: LngLat[]): [LngLat, LngLat] {
  const lngs = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
}

/**
 * Corners (TL, TR, BR, BL) for an image of the given pixel size, centered in the
 * current map view and filling `fill` (0–1) of it, keeping the image's aspect ratio.
 */
export function cornersInView(
  map: MapLibreMap,
  imageWidth: number,
  imageHeight: number,
  fill = 0.7,
): Corners {
  const canvas = map.getCanvas();
  const viewW = canvas.clientWidth;
  const viewH = canvas.clientHeight;
  const scale = Math.min(
    (viewW * fill) / imageWidth,
    (viewH * fill) / imageHeight,
  );
  const w = imageWidth * scale;
  const h = imageHeight * scale;
  const left = (viewW - w) / 2;
  const top = (viewH - h) / 2;
  const at = (x: number, y: number): LngLat => {
    const ll = map.unproject([x, y]);
    return [ll.lng, ll.lat];
  };
  return [
    at(left, top),
    at(left + w, top),
    at(left + w, top + h),
    at(left, top + h),
  ];
}

// --- GeoJSON builders -------------------------------------------------------

export const featureCollection = (features: Feature[]): FeatureCollection => ({
  type: "FeatureCollection",
  features,
});

const feature = (
  geometry: Geometry,
  properties: GeoJsonProperties = {},
): Feature => ({
  type: "Feature",
  geometry,
  properties,
});

export const polygonFeature = (ring: LngLat[], props?: GeoJsonProperties) =>
  feature({ type: "Polygon", coordinates: [ring] }, props);

export const lineFeature = (points: LngLat[], props?: GeoJsonProperties) =>
  feature({ type: "LineString", coordinates: points }, props);

export const multiLineFeature = (
  lines: LngLat[][],
  props?: GeoJsonProperties,
) => feature({ type: "MultiLineString", coordinates: lines }, props);

export const pointFeature = (point: LngLat, props?: GeoJsonProperties) =>
  feature({ type: "Point", coordinates: point }, props);

export const EMPTY_COLLECTION = featureCollection([]);
