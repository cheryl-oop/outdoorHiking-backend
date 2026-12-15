import { useEffect, useRef } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Soundwork } from "../../types/Soundwork";
import type { RouteGeometry, SelectedTrack } from "../../types/Track";

type Props = {
  soundworks: Soundwork[];
  selectedId: string | null;
  selectedTrack: SelectedTrack | null;
  focusTick: number;
  onSelect: (id: string) => void;
};

// Park Den Brandt, Antwerp (Wilrijk)
const PARK_CENTER: L.LatLngTuple = [51.18174, 4.40356];
// Park area with a small margin around it
const PARK_BOUNDS = L.latLngBounds([51.172, 4.386], [51.192, 4.423]);
const MIN_ZOOM = 15;
const MAX_ZOOM = 19;

// Saved walking path as Leaflet points (GeoJSON is [lng, lat])
function routePoints(geometry: RouteGeometry | null): L.LatLngTuple[] {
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

// Straight fallback line through the soundworks when no path is available
function straightPoints(
  selectedTrack: SelectedTrack,
  soundworks: Soundwork[],
): L.LatLngTuple[] {
  const byId = new Map(soundworks.map((sw) => [sw.id, sw]));
  return selectedTrack.soundworkIds
    .map((id) => byId.get(id))
    .filter((sw): sw is Soundwork => Boolean(sw))
    .map((sw) => [sw.lat, sw.lng] as L.LatLngTuple);
}

export const SoundworkMap = ({
  soundworks,
  selectedId,
  selectedTrack,
  focusTick,
  onSelect,
}: Props) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const lineRef = useRef<L.Polyline | null>(null);
  const fittedRef = useRef(false);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // Create the map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: PARK_CENTER,
      zoom: 16,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      maxBounds: PARK_BOUNDS,
      maxBoundsViscosity: 1.0,
      zoomControl: false,
    });

    L.control.zoom({ position: "topright" }).addTo(map);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: MAX_ZOOM,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      circleRef.current = null;
      lineRef.current = null;
      fittedRef.current = false;
    };
  }, []);

  // Fit the map to all soundworks on first load
  useEffect(() => {
    const map = mapRef.current;
    if (!map || fittedRef.current || soundworks.length === 0) return;

    const bounds = L.latLngBounds(
      soundworks.map((sw) => [sw.lat, sw.lng] as L.LatLngTuple),
    );
    map.fitBounds(bounds, { padding: [70, 70], maxZoom: 16 });
    fittedRef.current = true;
  }, [soundworks]);

  // Draw the pins. Selected pins and pins on the selected track are yellow.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const layer = L.layerGroup().addTo(map);
    const trackIds = new Set(selectedTrack?.soundworkIds ?? []);

    for (const sw of soundworks) {
      const active = sw.id === selectedId || trackIds.has(sw.id);
      const size = active ? 48 : 38;
      const icon = L.divIcon({
        className: "soundwork-pin-wrapper",
        html: `<div class="soundwork-pin${active ? " selected" : ""}">${sw.sound_number}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const marker = L.marker([sw.lat, sw.lng], {
        icon,
        zIndexOffset: active ? 1000 : 0,
        title: `${sw.sound_number} - ${sw.title}`,
      }).addTo(layer);

      marker.on("click", () => onSelectRef.current(sw.id));
    }

    return () => {
      layer.remove();
    };
  }, [soundworks, selectedId, selectedTrack]);

  // Show the selected track path, or focus the selected soundwork with its radius
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (circleRef.current) {
      circleRef.current.remove();
      circleRef.current = null;
    }
    if (lineRef.current) {
      lineRef.current.remove();
      lineRef.current = null;
    }

    if (selectedTrack) {
      const saved = routePoints(selectedTrack.routeGeometry);
      const points =
        saved.length >= 2 ? saved : straightPoints(selectedTrack, soundworks);

      if (points.length === 0) return;

      lineRef.current = L.polyline(points, {
        color: "#111111",
        weight: 6,
        opacity: 1,
        lineJoin: "round",
        lineCap: "round",
        interactive: false,
      }).addTo(map);

      if (points.length === 1) {
        map.flyTo(points[0], 17, { duration: 0.6 });
      } else {
        map.fitBounds(L.latLngBounds(points), {
          padding: [70, 70],
          maxZoom: 16,
          animate: true,
          duration: 0.6,
        });
      }
      return;
    }

    const sw = soundworks.find((s) => s.id === selectedId);
    if (!sw) return;

    circleRef.current = L.circle([sw.lat, sw.lng], {
      radius: sw.radius_m,
      color: "#111111",
      weight: 1.5,
      fillColor: "#f6e97a",
      fillOpacity: 0.18,
      interactive: false,
    }).addTo(map);

    map.flyTo([sw.lat, sw.lng], 17, { duration: 0.6 });
  }, [selectedId, selectedTrack, focusTick, soundworks]);

  return <div ref={containerRef} className="map-root" />;
};
