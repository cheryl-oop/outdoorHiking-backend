import { useEffect, useLayoutEffect, useRef } from "react";
import {
  Marker,
  type AddLayerObject,
  type GeoJSONSource,
  type ImageSource,
  type MapLayerMouseEvent,
  type MapMouseEvent,
} from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import type { Corners, LngLat } from "../types/Zone";
import { EMPTY_COLLECTION } from "./geo";
import { useMap } from "./MapContext";

/**
 * Layer id prefix for everything this app draws as vectors.
 * Image overlays are inserted below the first `app-` layer so zones stay on top.
 */
export const APP_LAYER_PREFIX = "app-";

/**
 * A ref that always holds the latest `value`, updated after each render.
 * Lets long-lived map listeners call the newest callback without re-subscribing.
 */
function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

/**
 * Adds a GeoJSON source plus layers while the component is mounted, and keeps the
 * source data in sync with `data`. `layers` is read once; make styles data-driven
 * (feature properties + expressions) instead of changing layers.
 */
export function useGeoJsonLayers(
  sourceId: string,
  data: FeatureCollection,
  layers: AddLayerObject[],
): void {
  const map = useMap();
  const layersRef = useRef(layers);

  useEffect(() => {
    if (!map) return;
    const layerSpecs = layersRef.current;
    map.addSource(sourceId, { type: "geojson", data: EMPTY_COLLECTION });
    for (const layer of layerSpecs) map.addLayer(layer);
    return () => {
      try {
        for (const layer of layerSpecs)
          if (map.getLayer(layer.id)) map.removeLayer(layer.id);
        if (map.getSource(sourceId)) map.removeSource(sourceId);
      } catch {
        /* map already destroyed */
      }
    };
  }, [map, sourceId]);

  useEffect(() => {
    void map?.getSource<GeoJSONSource>(sourceId)?.setData(data);
  }, [map, sourceId, data]);
}

export interface ImageOverlay {
  url: string;
  coordinates: Corners;
  opacity: number;
}

/** Shows an image stretched over 4 corners. Pass null to hide it. */
export function useImageOverlay(id: string, image: ImageOverlay | null): void {
  const map = useMap();
  const latest = useLatest(image);
  const url = image?.url ?? null;

  useEffect(() => {
    const img = latest.current;
    if (!map || !url || !img) return;
    const beforeId = map
      .getStyle()
      .layers.find((l) => l.id.startsWith(APP_LAYER_PREFIX))?.id;
    map.addSource(id, { type: "image", url, coordinates: img.coordinates });
    map.addLayer(
      {
        id,
        type: "raster",
        source: id,
        paint: { "raster-opacity": img.opacity, "raster-fade-duration": 0 },
      },
      beforeId,
    );
    return () => {
      try {
        if (map.getLayer(id)) map.removeLayer(id);
        if (map.getSource(id)) map.removeSource(id);
      } catch {
        /* map already destroyed */
      }
    };
  }, [map, id, url, latest]);

  const coordsKey = JSON.stringify(image?.coordinates ?? null);
  const opacity = image?.opacity;
  useEffect(() => {
    const img = latest.current;
    if (!map || !img || !map.getLayer(id)) return;
    map.getSource<ImageSource>(id)?.setCoordinates(img.coordinates);
    map.setPaintProperty(id, "raster-opacity", img.opacity);
  }, [map, id, coordsKey, opacity, latest]);
}

interface MapClickOptions {
  cursor?: string;
  disableDoubleClickZoom?: boolean;
}

/**
 * Calls `handler` on map clicks while it is non-null. Clicks on markers are ignored
 * (markers handle their own clicks).
 */
export function useMapClick(
  handler: ((point: LngLat, event: MapMouseEvent) => void) | null,
  { cursor = "crosshair", disableDoubleClickZoom = true }: MapClickOptions = {},
): void {
  const map = useMap();
  const ref = useLatest(handler);
  const active = handler !== null;

  useEffect(() => {
    if (!map || !active) return;
    const onClick = (e: MapMouseEvent) => {
      if (
        (e.originalEvent.target as HTMLElement | null)?.closest(
          ".maplibregl-marker",
        )
      )
        return;
      ref.current?.([e.lngLat.lng, e.lngLat.lat], e);
    };
    map.on("click", onClick);
    map.getCanvas().style.cursor = cursor;
    if (disableDoubleClickZoom) map.doubleClickZoom.disable();
    return () => {
      map.off("click", onClick);
      map.getCanvas().style.cursor = "";
      if (disableDoubleClickZoom) map.doubleClickZoom.enable();
    };
  }, [map, active, cursor, disableDoubleClickZoom, ref]);
}

/**
 * Reports which feature of `layerId` the mouse is over (by its `id` property),
 * or null when it leaves. Shows a pointer cursor while hovering. Off when `onHover` is null.
 */
export function useLayerHover(
  layerId: string,
  onHover: ((id: string | null) => void) | null,
): void {
  const map = useMap();
  const ref = useLatest(onHover);
  const active = onHover !== null;

  useEffect(() => {
    if (!map || !active) return;
    let current: string | null = null;
    const onMove = (e: MapLayerMouseEvent) => {
      const raw = e.features?.[0]?.properties?.id;
      const id = raw === undefined ? null : String(raw);
      map.getCanvas().style.cursor = "pointer";
      if (id !== current) {
        current = id;
        ref.current?.(id);
      }
    };
    const onLeave = () => {
      map.getCanvas().style.cursor = "";
      if (current !== null) {
        current = null;
        ref.current?.(null);
      }
    };
    map.on("mousemove", layerId, onMove);
    map.on("mouseleave", layerId, onLeave);
    return () => {
      map.off("mousemove", layerId, onMove);
      map.off("mouseleave", layerId, onLeave);
      onLeave();
    };
  }, [map, layerId, active, ref]);
}

interface MarkerOptions {
  /** Extra CSS class for the marker element. */
  className?: string;
  /** Text inside each marker, by index. */
  labels?: string[];
  onClick?: (index: number) => void;
}

/**
 * Renders one draggable marker per point. `onDrag(index, point)` fires while dragging.
 * Markers are reused across renders, so dragging stays smooth.
 */
export function useDraggableMarkers(
  points: LngLat[],
  onDrag: (index: number, point: LngLat) => void,
  { className = "", labels, onClick }: MarkerOptions = {},
): void {
  const map = useMap();
  const markers = useRef<Marker[]>([]);
  const callbacks = useLatest({ onDrag, onClick });

  useEffect(() => {
    if (!map) return;
    const list = markers.current;
    while (list.length > points.length) list.pop()!.remove();
    while (list.length < points.length) {
      const index = list.length;
      const el = document.createElement("div");
      el.className = `drag-marker ${className}`;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        callbacks.current.onClick?.(index);
      });
      const marker = new Marker({ element: el, draggable: true })
        .setLngLat(points[index])
        .addTo(map);
      marker.on("drag", () => {
        const ll = marker.getLngLat();
        callbacks.current.onDrag(index, [ll.lng, ll.lat]);
      });
      list.push(marker);
    }
    list.forEach((m, i) => {
      m.setLngLat(points[i]);
      m.getElement().textContent = labels?.[i] ?? "";
    });
  }, [map, points, className, labels, callbacks]);

  useEffect(
    () => () => {
      markers.current.forEach((m) => m.remove());
      markers.current = [];
    },
    [map],
  );
}
