import { useState, type DragEvent } from "react";
import type { Soundwork } from "../../types/Soundwork";
import type { Track } from "../../types/Track";
import type { TrackInput } from "../../api/tracks";
import { TrackMapPicker } from "../Track/TrackMapPicker";

type Props = {
  initial?: TrackInput;
  initialSoundworkIds?: string[];
  allSoundworks: Soundwork[];
  submitLabel: string;
  onSubmit: (values: TrackInput, soundworkIds: string[]) => Promise<void>;
};

export const TrackForm = ({
  initial,
  initialSoundworkIds = [],
  allSoundworks,
  submitLabel,
  onSubmit,
}: Props) => {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [duration, setDuration] = useState(String(initial?.duration_min ?? ""));
  const [distance, setDistance] = useState<Track["distance"]>(
    initial?.distance ?? "short",
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSoundworkIds);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overTarget, setOverTarget] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const byId = new Map(allSoundworks.map((s) => [s.id, s]));
  const totalAudioSeconds = selectedIds.reduce(
    (sum, id) => sum + (byId.get(id)?.duration_s ?? 0),
    0,
  );

  function toggleSoundwork(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function endDrag() {
    setDragId(null);
    setOverTarget(null);
  }

  function dropOnSelected(targetIndex: number | null) {
    const id = dragId;
    if (!id) return;
    setSelectedIds((prev) => {
      if (!prev.includes(id)) return prev;
      const rest = prev.filter((x) => x !== id);
      const to =
        targetIndex === null ? rest.length : Math.min(targetIndex, rest.length);
      return [...rest.slice(0, to), id, ...rest.slice(to)];
    });
    endDrag();
  }

  function allowDrop(e: DragEvent<HTMLElement>) {
    if (!dragId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }

  function leaveZone(e: DragEvent<HTMLElement>, target: string) {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setOverTarget((prev) => (prev === target ? null : prev));
  }

  return (
    <form
      className="form-card"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        try {
          await onSubmit(
            {
              name,
              description: description || null,
              duration_min: Number(duration),
              distance,
              image_url: initial?.image_url ?? null,
            },
            selectedIds,
          );
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Er is iets misgegaan",
          );
          setSaving(false);
        }
      }}
    >
      <section className="form-section">
        <div className="track-map-wrap">
          <TrackMapPicker
            soundworks={allSoundworks}
            selectedIds={selectedIds}
            onToggle={toggleSoundwork}
          />
        </div>
        <p className="form-hint">
          Klik op een pin om die aan de wandeling toe te voegen. Klik op meer dan
          één pin om het wandelpad te zien.
        </p>
      </section>

      <section className="form-section">
        <div className="form-section-head">
          <h2>Geluiden in deze wandeling</h2>
          <span className="track-count">{selectedIds.length} geselecteerd</span>
        </div>
        <ol
          className={`track-dropzone${
            overTarget === "sel-list" ? " drag-over" : ""
          }`}
          onDragOver={(e) => {
            allowDrop(e);
            if (e.target === e.currentTarget) setOverTarget("sel-list");
          }}
          onDragLeave={(e) => leaveZone(e, "sel-list")}
          onDrop={(e) => {
            e.preventDefault();
            dropOnSelected(null);
          }}
        >
          {selectedIds.length === 0 ? (
            <li className="track-drop-empty">
              Nog geen geluiden. Klik op een pin op de kaart om er een toe te voegen.
            </li>
          ) : (
            selectedIds.map((id, index) => {
              const sw = byId.get(id);
              const isFirst = index === 0;
              const isLast = index === selectedIds.length - 1;
              const classes = [
                dragId === id ? "dragging" : "",
                overTarget === `sel-${id}` && dragId !== id ? "drag-over" : "",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <li
                  key={id}
                  className={classes || undefined}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", id);
                    setDragId(id);
                    setOverTarget(null);
                  }}
                  onDragEnd={endDrag}
                  onDragOver={(e) => {
                    allowDrop(e);
                    e.stopPropagation();
                    if (dragId !== id) setOverTarget(`sel-${id}`);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    dropOnSelected(index);
                  }}
                >
                  <span className="track-number">
                    {sw?.sound_number ?? "?"}
                  </span>
                  <span className="track-item-title">
                    {sw?.title ?? "Onbekend geluid"}
                  </span>
                  {isFirst && (
                    <span className="track-end-tag track-start-tag">
                      Start
                    </span>
                  )}
                  {isLast && (
                    <span className="track-end-tag track-finish-tag">
                      Einde
                    </span>
                  )}
                  <button
                    className="btn btn-red"
                    type="button"
                    onClick={() => toggleSoundwork(id)}
                  >
                    Verwijderen
                  </button>
                </li>
              );
            })
          )}
        </ol>
        <p className="form-hint">
          Sleep om de volgorde te wijzigen. Klik op een gele pin op de kaart om die te verwijderen.
        </p>
        {selectedIds.length > 0 && (
          <p className="track-total">
            Totale audio: {Math.round(totalAudioSeconds / 60)} min
          </p>
        )}
      </section>

      <section className="form-section">
        <h2>Wandeldetails</h2>
        <div className="form-grid">
          <label className="field field--wide">
            <span>Naam</span>
            <input
              placeholder="bijv. Rondje park"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Duur (minuten)</span>
            <input
              type="number"
              min="0"
              placeholder="e.g. 30"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Afstand</span>
            <select
              value={distance}
              onChange={(e) => setDistance(e.target.value as Track["distance"])}
            >
              <option value="short">Kort</option>
              <option value="medium">Gemiddeld</option>
              <option value="long">Lang</option>
            </select>
          </label>
          <label className="field field--wide">
            <span>Description (optional)</span>
            <textarea
              placeholder="Korte beschrijving van de wandeling"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
        </div>
      </section>

      {error && <p className="error">{error}</p>}
      <div className="form-actions">
        <button className="btn btn-blue" type="submit" disabled={saving}>
          {saving ? "Opslaan..." : submitLabel}
        </button>
      </div>
    </form>
  );
};
