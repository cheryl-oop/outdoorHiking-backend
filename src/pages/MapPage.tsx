import { useCallback, useEffect, useState } from "react";
import { Header } from "../componenten/Layout/Header";
import { ZonesPanel } from "../componenten/Map/ZonesPanel";
import { OverlaysPanel } from "../componenten/Map/OverlaysPanel";
import { errorText, getZones } from "../api/zones";
import { getOverlays } from "../api/overlays";
import type { MapOverlay, Zone } from "../types/Zone";
import { MapCanvas, MapProvider } from "../map/MapContext";
import { OverlayImage, ZonesLayer } from "../map/layers";
import "../componenten/Map/MapPage.css";

type Tab = "zones" | "image";

/**
 * Map page: draw a zone for each soundwork, set the playback priority and
 * place the client's map image. The app reads all of this from Supabase.
 */
export const MapPage = () => {
  const [tab, setTab] = useState<Tab>("zones");
  const [zones, setZones] = useState<Zone[]>([]);
  const [overlays, setOverlays] = useState<MapOverlay[]>([]);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [overlayDraftOpen, setOverlayDraftOpen] = useState(false);

  const reloadZones = useCallback(
    () =>
      getZones()
        .then(setZones)
        .catch((err) => setError(errorText(err))),
    [],
  );
  const reloadOverlays = useCallback(
    () =>
      getOverlays()
        .then(setOverlays)
        .catch((err) => setError(errorText(err))),
    [],
  );

  useEffect(() => {
    void reloadZones();
    void reloadOverlays();
  }, [reloadZones, reloadOverlays]);

  const active = overlays.find((o) => o.is_active) ?? null;

  return (
    <div className="map-page">
      <Header />
      <MapProvider>
        <div className="zm-layout">
          <aside className="zm-sidebar">
            <nav className="zm-tabs">
              <button
                className={tab === "zones" ? "zm-tab active" : "zm-tab"}
                onClick={() => setTab("zones")}
              >
                Zones
              </button>
              <button
                className={tab === "image" ? "zm-tab active" : "zm-tab"}
                onClick={() => {
                  setEditingId(null);
                  setTab("image");
                }}
              >
                Map image
              </button>
            </nav>
            <div className="zm-panel">
              {error && <p className="error">{error}</p>}
              {tab === "zones" ? (
                <ZonesPanel
                  zones={zones}
                  editingId={editingId}
                  setEditingId={setEditingId}
                  reload={reloadZones}
                  hoveredId={hoveredId}
                  setHoveredId={setHoveredId}
                />
              ) : (
                <OverlaysPanel
                  overlays={overlays}
                  reload={reloadOverlays}
                  onDraftOpen={setOverlayDraftOpen}
                />
              )}
            </div>
          </aside>
          <div className="zm-map-area">
            <MapCanvas />
            <OverlayImage
              id="overlay-active"
              image={
                active && !overlayDraftOpen
                  ? {
                      url: active.image_url,
                      coordinates: active.coordinates,
                      opacity: active.opacity,
                    }
                  : null
              }
            />
            <ZonesLayer
              zones={zones}
              hiddenId={editingId}
              onSelect={tab === "zones" && !editingId ? setEditingId : null}
              hoveredId={hoveredId}
              onHover={setHoveredId}
            />
          </div>
        </div>
      </MapProvider>
    </div>
  );
};
