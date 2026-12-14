import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Map as MapLibreMap,
  NavigationControl,
  ScaleControl,
  setWorkerUrl,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MAP_CENTER, MAP_STYLE_URL, MAP_ZOOM } from "./config";

// maplibre v6 looks for its worker next to its own file, which Vite moves.
// scripts/copy-maplibre-worker.mjs puts an untouched copy in public/ (runs before dev/build).
setWorkerUrl(`${import.meta.env.BASE_URL}maplibre-gl-worker.mjs`);

type MapContextValue = {
  map: MapLibreMap | null;
  setMap: (map: MapLibreMap | null) => void;
};

const MapContext = createContext<MapContextValue | null>(null);

/**
 * Shares one MapLibre map between the map canvas and the side panels.
 * `map` is null until the style has loaded.
 */
export function MapProvider({ children }: { children: ReactNode }) {
  const [map, setMap] = useState<MapLibreMap | null>(null);
  return (
    <MapContext.Provider value={{ map, setMap }}>
      {children}
    </MapContext.Provider>
  );
}

/** The loaded map, or null while it is still loading. */
// eslint-disable-next-line react-refresh/only-export-components -- hook shares the context
export function useMap(): MapLibreMap | null {
  const ctx = useContext(MapContext);
  if (!ctx) throw new Error("useMap must be used inside <MapProvider>");
  return ctx.map;
}

/** The element the map renders into. Render once, inside <MapProvider>. */
export function MapCanvas() {
  const ctx = useContext(MapContext);
  if (!ctx) throw new Error("MapCanvas must be used inside <MapProvider>");
  const { setMap } = ctx;
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const map = new MapLibreMap({
      container: container.current!,
      style: MAP_STYLE_URL,
      center: MAP_CENTER,
      zoom: MAP_ZOOM,
    });
    map.addControl(new NavigationControl(), "top-right");
    map.addControl(new ScaleControl({ unit: "metric" }), "bottom-left");
    map.on("load", () => setMap(map));
    map.on("error", (e) => console.error("[map]", e.error));
    return () => {
      setMap(null);
      map.remove();
    };
  }, [setMap]);

  return <div ref={container} className="map-canvas" />;
}
