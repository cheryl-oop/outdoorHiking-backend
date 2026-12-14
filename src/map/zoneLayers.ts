import type { AddLayerObject } from "maplibre-gl";
import type { Feature } from "geojson";
import type { LngLat, Zone } from "../types/Zone";
import {
  circleRing,
  clipLineToRing,
  multiLineFeature,
  pointFeature,
  polygonFeature,
} from "./geo";

/** Pure helpers for drawing zones: colours, GeoJSON features and layer specs. */

/** Map colours, shared by all layers. */
export const COLORS = {
  zone: "#3b82f6",
  radius: "#f59e0b",
  landmark: "#dc2626",
  draft: "#16a34a",
} as const;

/** Quick-pick zone colours (any colour is allowed via the picker). */
export const ZONE_COLOR_PRESETS = [
  "#3b82f6",
  "#ef4444",
  "#f59e0b",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#64748b",
];

/** The landmark of a soundwork: its own lat/lng point. */
export const landmarkOf = (z: Pick<Zone, "lat" | "lng">): LngLat => [
  z.lng,
  z.lat,
];

/**
 * Features for one zone: its area, its radius circle and its landmark.
 * `clipRadius` draws only the part of the circle inside the area (used when not editing).
 */
export function zoneFeatures(
  area: LngLat[],
  landmark: LngLat | null,
  radiusM: number,
  props: Record<string, unknown>,
  { clipRadius = false } = {},
): Feature[] {
  const features: Feature[] = [];
  const hasArea = area.length >= 4;
  if (hasArea) features.push(polygonFeature(area, { ...props, kind: "area" }));
  if (landmark) {
    const circle = circleRing(landmark, radiusM, 128);
    features.push(
      clipRadius && hasArea
        ? multiLineFeature(clipLineToRing(circle, area), {
            ...props,
            kind: "radius",
          })
        : polygonFeature(circle, { ...props, kind: "radius" }),
    );
    features.push(pointFeature(landmark, { ...props, kind: "landmark" }));
  }
  return features;
}

/**
 * Layer specs for area/radius/landmark features in one source.
 * Areas use the feature's `color` property, falling back to `fallbackColor`.
 */
export function zoneLayerSpecs(
  prefix: string,
  source: string,
  fallbackColor: string,
): AddLayerObject[] {
  return [
    {
      id: `${prefix}-fill`,
      type: "fill",
      source,
      filter: ["==", ["get", "kind"], "area"],
      paint: {
        "fill-color": ["coalesce", ["get", "color"], fallbackColor],
        "fill-opacity": [
          "case",
          ["boolean", ["get", "hover"], false],
          0.45,
          0.25,
        ],
      },
    },
    {
      id: `${prefix}-line`,
      type: "line",
      source,
      filter: ["==", ["get", "kind"], "area"],
      paint: {
        "line-color": ["coalesce", ["get", "color"], fallbackColor],
        "line-width": ["case", ["boolean", ["get", "hover"], false], 3.5, 2],
      },
    },
    {
      id: `${prefix}-radius`,
      type: "line",
      source,
      filter: ["==", ["get", "kind"], "radius"],
      paint: {
        "line-color": COLORS.radius,
        "line-width": 2,
        "line-dasharray": [2, 2],
      },
    },
    {
      id: `${prefix}-landmark`,
      type: "circle",
      source,
      filter: ["==", ["get", "kind"], "landmark"],
      paint: {
        "circle-radius": ["case", ["boolean", ["get", "hover"], false], 8, 6],
        "circle-color": COLORS.landmark,
        "circle-stroke-color": "#fff",
        "circle-stroke-width": 2,
      },
    },
  ];
}
