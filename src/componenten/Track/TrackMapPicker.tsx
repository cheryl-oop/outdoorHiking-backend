import { useEffect, useRef, useState } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Soundwork } from "../../types/Soundwork";
import type { RouteGeometry } from "../../types/Track";
import { fetchWalkingRoute } from "../../api/routing";
import {
  createParkMap,
  moveToSchool,
  routePoints,
  straightPoints,
} from "../../utils/map";

type Props = {
  soundworks: Soundwork[];
  selectedIds: string[];
  onToggle: (id: string) => void;
};

export const TrackMapPicker = ({
  soundworks,
  selectedIds,
  onToggle,
}: Props) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const onToggleRef = useRef(onToggle);
  const selectionKey = selectedIds.join(",");
  const [routeState, setRouteState] = useState<{
    key: string;
    geometry: RouteGeometry | null;
  } | null>(null);
  const [atSchool, setAtSchool] = useState(false);

  useEffect(() => {
    onToggleRef.current = onToggle;
  }, [onToggle]);

  // Create the map once, focused on the park
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = createParkMap(containerRef.current, {
      scrollWheelZoom: false,
    });
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Draw the pins. Selected pins are yellow, like on the main map.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const layer = L.layerGroup().addTo(map);
    const selected = new Set(selectedIds);

    for (const sw of soundworks) {
      const active = selected.has(sw.id);
      const size = active ? 42 : 34;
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

      marker.on("click", () => onToggleRef.current(sw.id));
    }

    return () => {
      layer.remove();
    };
  }, [soundworks, selectedIds]);

  // Ask OSRM for the walking path through the selected soundworks, in order
  useEffect(() => {
    if (selectedIds.length < 2) return;

    const byId = new Map(soundworks.map((s) => [s.id, s]));
    const points = selectedIds
      .map((id) => byId.get(id))
      .filter((sw): sw is Soundwork => Boolean(sw))
      .map((sw) => ({ lat: sw.lat, lng: sw.lng }));
    if (points.length < 2) return;

    let cancelled = false;
    fetchWalkingRoute(points).then((geometry) => {
      if (!cancelled) setRouteState({ key: selectionKey, geometry });
    });

    return () => {
      cancelled = true;
    };
  }, [selectedIds, soundworks, selectionKey]);

  // Draw the walking path, or a straight line while it loads or if it fails
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (selectedIds.length < 2) return;

    const geometry =
      routeState && routeState.key === selectionKey
        ? routeState.geometry
        : null;
    const saved = routePoints(geometry);
    const points =
      saved.length >= 2 ? saved : straightPoints(selectedIds, soundworks);
    if (points.length < 2) return;

    const line = L.polyline(points, {
      color: "#111111",
      weight: 6,
      opacity: 1,
      lineJoin: "round",
      lineCap: "round",
      interactive: false,
    }).addTo(map);

    return () => {
      line.remove();
    };
  }, [selectedIds, soundworks, routeState, selectionKey]);

  function handleSchoolClick() {
    const map = mapRef.current;
    if (!map) return;
    const next = !atSchool;
    setAtSchool(next);
    moveToSchool(map, next);
  }

  return (
    <div className="map-wrap">
      <div ref={containerRef} className="track-map-root" />
      <button
        type="button"
        className="map-test-btn"
        onClick={handleSchoolClick}
      >
        {atSchool ? "Terug naar park" : "Test: school"}
      </button>
    </div>
  );
};
