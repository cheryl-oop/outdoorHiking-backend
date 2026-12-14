import { useMemo } from "react";
import type { AddLayerObject } from "maplibre-gl";
import type { Zone } from "../types/Zone";
import { featureCollection } from "./geo";
import {
  useGeoJsonLayers,
  useImageOverlay,
  useLayerHover,
  useMapClick,
  type ImageOverlay,
} from "./hooks";
import { useMap } from "./MapContext";
import { COLORS, landmarkOf, zoneFeatures, zoneLayerSpecs } from "./zoneLayers";

const zoneSpecs = zoneLayerSpecs("app-zones", "app-zones", COLORS.zone);
// The label sits just below the landmark dot, so text never hides it.
const ZONE_LAYERS: AddLayerObject[] = [
  ...zoneSpecs.slice(0, -1),
  {
    id: "app-zones-label",
    type: "symbol",
    source: "app-zones",
    filter: ["==", ["get", "kind"], "landmark"],
    layout: {
      "text-field": ["get", "label"],
      "text-font": ["Noto Sans Regular"],
      "text-size": 13,
      "text-offset": [0, 1.2],
      "text-anchor": "top",
    },
    paint: {
      "text-color": "#1e1e1e",
      "text-halo-color": "#fff",
      "text-halo-width": 1.5,
    },
  },
  zoneSpecs.at(-1)!,
];
const CLICKABLE_LAYERS = ["app-zones-fill", "app-zones-landmark"];

type ZonesLayerProps = {
  zones: Zone[];
  /** Zone currently being edited, drawn by the editor instead. */
  hiddenId: string | null;
  /** When set, clicking a zone or landmark calls this with its id. Also enables hover. */
  onSelect: ((id: string) => void) | null;
  /** Zone drawn highlighted (hovered here or in the list). */
  hoveredId: string | null;
  onHover: (id: string | null) => void;
};

/**
 * Draws every soundwork: its zone (if drawn), the part of its radius inside
 * the zone (the full circle when there is no zone yet), its landmark and label.
 */
export function ZonesLayer({
  zones,
  hiddenId,
  onSelect,
  hoveredId,
  onHover,
}: ZonesLayerProps) {
  const map = useMap();
  const data = useMemo(
    () =>
      featureCollection(
        zones
          .filter((z) => z.id !== hiddenId)
          .flatMap((z) =>
            zoneFeatures(
              z.area?.coordinates[0] ?? [],
              landmarkOf(z),
              z.radius_m,
              {
                id: z.id,
                label: `${z.sound_number}. ${z.title}`,
                color: z.color,
                hover: z.id === hoveredId,
              },
              { clipRadius: true },
            ),
          ),
      ),
    [zones, hiddenId, hoveredId],
  );
  useGeoJsonLayers("app-zones", data, ZONE_LAYERS);
  useLayerHover("app-zones-fill", onSelect ? onHover : null);
  useLayerHover("app-zones-landmark", onSelect ? onHover : null);

  useMapClick(
    onSelect && map
      ? (_point, e) => {
          const hit = map.queryRenderedFeatures(e.point, {
            layers: CLICKABLE_LAYERS,
          })[0];
          if (hit) onSelect(String(hit.properties.id));
        }
      : null,
    { cursor: "", disableDoubleClickZoom: false },
  );
  return null;
}

/** Draws an image overlay (client map). Renders nothing in React. */
export function OverlayImage({
  id,
  image,
}: {
  id: string;
  image: ImageOverlay | null;
}) {
  useImageOverlay(id, image);
  return null;
}
