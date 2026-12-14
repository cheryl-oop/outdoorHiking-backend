import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Corners, LngLat, MapOverlay } from "../../types/Zone";
import {
  activateOverlay,
  addOverlay,
  deleteOverlay,
  updateOverlay,
  validateImage,
} from "../../api/overlays";
import { errorText } from "../../api/zones";
import { cornersInView } from "../../map/geo";
import { useDraggableMarkers } from "../../map/hooks";
import { OverlayImage } from "../../map/layers";
import { useMap } from "../../map/MapContext";

const CORNER_LABELS = ["TL", "TR", "BR", "BL"];
const CORNER_NAMES = ["Top left", "Top right", "Bottom right", "Bottom left"];

type Draft = {
  id?: string;
  name: string;
  file?: File;
  url: string | null;
  size: { w: number; h: number } | null;
  coordinates: Corners | null;
  opacity: number;
  activate: boolean;
};

type Props = {
  overlays: MapOverlay[];
  reload: () => Promise<void>;
  /** Tells the page to hide the active image while a draft preview is shown. */
  onDraftOpen: (open: boolean) => void;
};

/** Upload the client's map image and pin its 4 corners to real coordinates. */
export function OverlaysPanel({ overlays, reload, onDraftOpen }: Props) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");

  const draftOpen = draft !== null;
  useEffect(() => {
    onDraftOpen(draftOpen);
    return () => onDraftOpen(false);
  }, [draftOpen, onDraftOpen]);

  async function run(action: () => Promise<unknown>) {
    setError("");
    try {
      await action();
      await reload();
    } catch (err) {
      setError(errorText(err));
    }
  }

  if (draft) {
    return (
      <OverlayEditor
        draft={draft}
        setDraft={setDraft}
        onDone={async () => {
          await reload();
          setDraft(null);
        }}
      />
    );
  }

  return (
    <div className="zm-stack">
      <button
        className="zm-primary"
        onClick={() =>
          setDraft({
            name: "",
            url: null,
            size: null,
            coordinates: null,
            opacity: 0.8,
            activate: !overlays.some((o) => o.is_active),
          })
        }
      >
        + Upload map image
      </button>
      <p className="zm-muted zm-small">
        The client's illustrated map is stretched over 4 real-world corners and
        shown on top of the base map, here and in the app. Only one image can be
        active.
      </p>
      {error && <p className="error">{error}</p>}
      <ul className="zm-list">
        {overlays.map((o) => (
          <li key={o.id} className="zm-card zm-stack zm-tight">
            <div className="zm-row zm-between">
              <strong>{o.name}</strong>
              {o.is_active && <span className="zm-badge">active</span>}
            </div>
            <img className="zm-thumb" src={o.image_url} alt="" />
            <div className="zm-row">
              <button
                className="zm-link"
                onClick={() =>
                  run(() => activateOverlay(o.is_active ? null : o.id))
                }
              >
                {o.is_active ? "Hide" : "Make active"}
              </button>
              <button
                className="zm-link"
                onClick={() =>
                  setDraft({
                    id: o.id,
                    name: o.name,
                    url: o.image_url,
                    size: null,
                    coordinates: o.coordinates,
                    opacity: o.opacity,
                    activate: o.is_active,
                  })
                }
              >
                Edit position
              </button>
              <button
                className="zm-link zm-danger-text"
                onClick={() =>
                  confirm(`Delete "${o.name}"?`) &&
                  void run(() => deleteOverlay(o))
                }
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function loadImageSize(url: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error("Could not read the image."));
    img.src = url;
  });
}

type EditorProps = {
  draft: Draft;
  setDraft: (update: (d: Draft | null) => Draft | null) => void;
  onDone: () => Promise<void>;
};

function OverlayEditor({ draft, setDraft, onDone }: EditorProps) {
  const map = useMap();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isNew = draft.id === undefined;
  const update = (patch: Partial<Draft>) =>
    setDraft((d) => (d ? { ...d, ...patch } : d));

  // Revoke local preview URLs when they're replaced or the editor closes.
  useEffect(() => {
    const url = draft.url;
    return () => {
      if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
    };
  }, [draft.url]);

  async function fitToView(url = draft.url, known = draft.size) {
    if (!map || !url) return;
    try {
      const size = known ?? (await loadImageSize(url));
      update({ size, coordinates: cornersInView(map, size.w, size.h) });
    } catch (err) {
      setError(errorText(err));
    }
  }

  function pickFile(file: File | undefined) {
    if (!file) return;
    const problem = validateImage(file);
    if (problem) return setError(problem);
    setError("");
    const url = URL.createObjectURL(file);
    update({
      file,
      url,
      size: null,
      name: draft.name || file.name.replace(/\.[^.]+$/, ""),
    });
    void fitToView(url, null);
  }

  const corners = useMemo<LngLat[]>(
    () => draft.coordinates ?? [],
    [draft.coordinates],
  );
  const moveCorner = (i: number, p: LngLat) =>
    setDraft((d) =>
      d?.coordinates
        ? {
            ...d,
            coordinates: d.coordinates.map((c, j) =>
              j === i ? p : c,
            ) as Corners,
          }
        : d,
    );
  useDraggableMarkers(corners, moveCorner, {
    className: "corner",
    labels: CORNER_LABELS,
  });

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft.coordinates) return;
    setBusy(true);
    setError("");
    const input = {
      name: draft.name.trim(),
      coordinates: draft.coordinates,
      opacity: draft.opacity,
    };
    try {
      if (isNew) {
        if (!draft.file) throw new Error("Choose an image first.");
        await addOverlay(draft.file, input, draft.activate);
      } else {
        await updateOverlay(draft.id!, input);
      }
      await onDone();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <form className="zm-stack" onSubmit={save}>
      <OverlayImage
        id="overlay-draft"
        image={
          draft.url && draft.coordinates
            ? {
                url: draft.url,
                coordinates: draft.coordinates,
                opacity: draft.opacity,
              }
            : null
        }
      />
      <div className="zm-row zm-between">
        <h2>{isNew ? "Upload map image" : "Edit map image"}</h2>
        <button
          type="button"
          className="zm-link"
          onClick={() => setDraft(() => null)}
        >
          Cancel
        </button>
      </div>

      {isNew && (
        <label className="zm-field">
          <span>Image (PNG, JPG or WebP)</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
        </label>
      )}

      <label className="zm-field">
        <span>Name</span>
        <input
          value={draft.name}
          onChange={(e) => update({ name: e.target.value })}
          maxLength={120}
          required
        />
      </label>

      <label className="zm-field">
        <span>
          Opacity: <strong>{Math.round(draft.opacity * 100)}%</strong>
        </span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={draft.opacity}
          onChange={(e) => update({ opacity: Number(e.target.value) })}
        />
      </label>

      {draft.coordinates && (
        <>
          <p className="zm-hint">
            Drag the TL / TR / BR / BL markers onto matching points of the real
            map, or type exact coordinates.
          </p>
          <button type="button" onClick={() => fitToView()}>
            Reset to current view
          </button>
          <table className="zm-coords">
            <thead>
              <tr>
                <th />
                <th>Longitude</th>
                <th>Latitude</th>
              </tr>
            </thead>
            <tbody>
              {draft.coordinates.map((c, i) => (
                <tr key={i}>
                  <td title={CORNER_NAMES[i]}>{CORNER_LABELS[i]}</td>
                  {[0, 1].map((axis) => (
                    <td key={axis}>
                      <input
                        type="number"
                        step="0.000001"
                        value={Number(c[axis].toFixed(6))}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v))
                            moveCorner(i, axis === 0 ? [v, c[1]] : [c[0], v]);
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {isNew && (
        <label className="zm-check">
          <input
            type="checkbox"
            checked={draft.activate}
            onChange={(e) => update({ activate: e.target.checked })}
          />
          Make active (show in the app)
        </label>
      )}

      {error && <p className="error">{error}</p>}
      <button
        className="zm-primary"
        disabled={busy || !draft.coordinates || (isNew && !draft.file)}
      >
        {busy ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
