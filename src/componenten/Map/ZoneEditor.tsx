import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Link } from "react-router";
import type { AddLayerObject } from "maplibre-gl";
import type { LngLat, Zone, ZoneInput } from "../../types/Zone";
import { errorText, updateZone } from "../../api/zones";
import {
  bounds,
  closeRing,
  featureCollection,
  lineFeature,
} from "../../map/geo";
import {
  useDraggableMarkers,
  useGeoJsonLayers,
  useMapClick,
} from "../../map/hooks";
import {
  COLORS,
  landmarkOf,
  ZONE_COLOR_PRESETS,
  zoneFeatures,
  zoneLayerSpecs,
} from "../../map/zoneLayers";
import { useMap } from "../../map/MapContext";

/** draw: clicking adds corners · edit: drag corners and the landmark to adjust */
type Step = "draw" | "edit";

const DRAFT_LAYERS: AddLayerObject[] = [
  ...zoneLayerSpecs("app-draft", "app-draft", COLORS.draft),
  {
    id: "app-draft-outline",
    type: "line",
    source: "app-draft",
    filter: ["==", ["get", "kind"], "outline"],
    paint: {
      "line-color": COLORS.draft,
      "line-width": 2,
      "line-dasharray": [1, 1],
    },
  },
];

const RADIUS_MIN = 5;
const RADIUS_MAX = 300;

type Props = {
  zone: Zone;
  onClose: () => void;
  onSaved: () => Promise<void>;
};

/**
 * Edit the zone of one soundwork: draw its shape, drag its landmark (the
 * soundwork's lat/lng) and set its radius and colour. Title, mp3 and the rest
 * stay on the normal soundwork form.
 */
export function ZoneEditor({ zone, onClose, onSaved }: Props) {
  const map = useMap();
  const [points, setPoints] = useState<LngLat[]>(
    () => zone.area?.coordinates[0].slice(0, -1) ?? [],
  );
  const [landmark, setLandmark] = useState<LngLat>(() => landmarkOf(zone));
  const [radiusM, setRadiusM] = useState(zone.radius_m);
  const [color, setColor] = useState(zone.color);
  const [step, setStep] = useState<Step>(zone.area ? "edit" : "draw");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Zoom to the zone (or the landmark when no zone is drawn yet).
  useEffect(() => {
    if (!map) return;
    const ring = zone.area?.coordinates[0];
    if (ring)
      map.fitBounds(bounds(ring), { padding: 80, maxZoom: 19, duration: 500 });
    else
      map.easeTo({
        center: landmarkOf(zone),
        zoom: Math.max(map.getZoom(), 17),
        duration: 500,
      });
  }, [map, zone]);

  const finishShape = useCallback(() => {
    if (points.length >= 3) setStep("edit");
  }, [points.length]);

  // While drawing, each map click adds a corner.
  useMapClick(
    step === "draw" ? (p) => setPoints((prev) => [...prev, p]) : null,
  );

  // Draggable corners; clicking the first corner closes the shape.
  useDraggableMarkers(
    points,
    (i, p) => setPoints((prev) => prev.map((q, j) => (j === i ? p : q))),
    {
      className: "vertex",
      onClick: (i) => {
        if (step === "draw" && i === 0) finishShape();
      },
    },
  );

  const landmarkPoints = useMemo(() => [landmark], [landmark]);
  useDraggableMarkers(landmarkPoints, (_i, p) => setLandmark(p), {
    className: "landmark",
  });

  // Preview: open outline while drawing, filled shape afterwards, plus the radius circle.
  const draft = useMemo(() => {
    const closed = step === "edit" && points.length >= 3;
    const features = zoneFeatures(
      closed ? closeRing(points) : [],
      landmark,
      radiusM,
      { color },
    );
    if (!closed && points.length >= 2)
      features.push(lineFeature(points, { kind: "outline" }));
    return featureCollection(features);
  }, [points, landmark, radiusM, step, color]);
  useGeoJsonLayers("app-draft", draft, DRAFT_LAYERS);

  async function save(input: ZoneInput) {
    setBusy(true);
    setError("");
    try {
      await updateZone(zone.id, input);
      await onSaved();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const hasShape = points.length >= 3;
    void save({
      lng: landmark[0],
      lat: landmark[1],
      radius_m: radiusM,
      color,
      area: hasShape
        ? { type: "Polygon", coordinates: [closeRing(points)] }
        : null,
    });
  }

  function removeShape() {
    if (
      !confirm(
        `Remove the zone of "${zone.title}"? The soundwork itself stays.`,
      )
    )
      return;
    void save({
      lng: landmark[0],
      lat: landmark[1],
      radius_m: radiusM,
      color,
      area: null,
    });
  }

  // A half-drawn shape can't be saved; no shape at all is fine (landmark/radius only).
  const canSave = !busy && (step === "edit" || points.length === 0);

  return (
    <form className="zm-stack" onSubmit={submit}>
      <div className="zm-row zm-between">
        <h2>
          {zone.sound_number}. {zone.title}
        </h2>
        <button type="button" className="zm-link" onClick={onClose}>
          Cancel
        </button>
      </div>

      <p className="zm-hint">
        {step === "draw"
          ? points.length < 3
            ? `Click on the map to add the zone's corners (${points.length}/3 minimum).`
            : 'Keep adding corners, or click the first corner / "Finish shape" to close it.'
          : "Drag the corners or the red landmark to adjust. The dashed circle is where the song can be heard; it may reach outside the zone."}
      </p>

      {step === "draw" ? (
        <div className="zm-row">
          <button
            type="button"
            onClick={() => setPoints((p) => p.slice(0, -1))}
            disabled={!points.length}
          >
            Undo corner
          </button>
          <button
            type="button"
            className="zm-primary"
            onClick={finishShape}
            disabled={points.length < 3}
          >
            Finish shape
          </button>
        </div>
      ) : (
        <div className="zm-row">
          <button
            type="button"
            onClick={() => {
              setPoints([]);
              setStep("draw");
            }}
          >
            Redraw shape
          </button>
        </div>
      )}

      <div className="zm-field">
        <span>Colour</span>
        <div className="zm-row zm-wrap">
          {ZONE_COLOR_PRESETS.map((c) => (
            <button
              key={c}
              type="button"
              className={
                c === color.toLowerCase() ? "zm-swatch selected" : "zm-swatch"
              }
              style={{ background: c }}
              onClick={() => setColor(c)}
              aria-label={`Colour ${c}`}
            />
          ))}
          <input
            type="color"
            className="zm-color-input"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            title="Pick any colour"
          />
        </div>
      </div>

      <label className="zm-field">
        <span>
          Radius around the landmark: <strong>{Math.round(radiusM)} m</strong>
        </span>
        <div className="zm-row">
          <input
            type="range"
            min={RADIUS_MIN}
            max={RADIUS_MAX}
            value={Math.min(radiusM, RADIUS_MAX)}
            onChange={(e) => setRadiusM(Number(e.target.value))}
          />
          <input
            type="number"
            className="zm-narrow"
            min={1}
            max={10000}
            value={radiusM}
            onChange={(e) =>
              setRadiusM(Math.max(1, Number(e.target.value) || 1))
            }
          />
        </div>
      </label>

      <p className="zm-muted zm-small">
        Landmark: {landmark[1].toFixed(6)}, {landmark[0].toFixed(6)}
      </p>

      {error && <p className="error">{error}</p>}

      <div className="zm-row zm-between">
        <button className="zm-primary" disabled={!canSave}>
          {busy ? "Saving..." : "Save zone"}
        </button>
        {zone.area && (
          <button
            type="button"
            className="zm-danger"
            onClick={removeShape}
            disabled={busy}
          >
            Remove zone
          </button>
        )}
      </div>

      <Link className="zm-link" to={`/soundworks/${zone.id}/edit`}>
        Edit title, mp3 and other details →
      </Link>
    </form>
  );
}
