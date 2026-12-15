import { useState } from "react";
import type { Soundwork } from "../../types/Soundwork";
import type { Track } from "../../types/Track";
import type { TrackInput } from "../../api/tracks";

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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const byId = new Map(allSoundworks.map((s) => [s.id, s]));
  const available = allSoundworks.filter((s) => !selectedIds.includes(s.id));
  const totalAudioSeconds = selectedIds.reduce(
    (sum, id) => sum + (byId.get(id)?.duration_s ?? 0),
    0,
  );

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= selectedIds.length) return;
    setSelectedIds((prev) => {
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  }

  return (
    <form
      className="track-form"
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
            err instanceof Error ? err.message : "Something went wrong",
          );
          setSaving(false);
        }
      }}
    >
      <section className="track-form-section">
        <h2>Track details</h2>
        <div className="track-form-grid">
          <label className="field field--wide">
            <span>Name</span>
            <input
              placeholder="e.g. Park loop"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Duration (minutes)</span>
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
            <span>Distance</span>
            <select
              value={distance}
              onChange={(e) => setDistance(e.target.value as Track["distance"])}
            >
              <option value="short">Short</option>
              <option value="medium">Medium</option>
              <option value="long">Long</option>
            </select>
          </label>
          <label className="field field--wide">
            <span>Description (optional)</span>
            <textarea
              placeholder="Short description of the track"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="track-form-section">
        <div className="track-form-section-head">
          <h2>Soundworks in this track</h2>
          <span className="track-count">{selectedIds.length} selected</span>
        </div>
        {selectedIds.length === 0 ? (
          <p className="track-empty">
            No soundworks selected yet. Add them from the list below.
          </p>
        ) : (
          <ol className="track-picked">
            {selectedIds.map((id, index) => (
              <li key={id}>
                <span className="track-picked-order">{index + 1}</span>
                <span className="track-picked-title">
                  {byId.get(id)?.title ?? "Unknown soundwork"}
                </span>
                <button
                  className="btn btn-green"
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  aria-label="Move up"
                >
                  ↑
                </button>
                <button
                  className="btn btn-green"
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === selectedIds.length - 1}
                  aria-label="Move down"
                >
                  ↓
                </button>
                <button
                  className="btn btn-red"
                  type="button"
                  onClick={() =>
                    setSelectedIds((prev) => prev.filter((x) => x !== id))
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ol>
        )}
        {selectedIds.length > 0 && (
          <p className="track-total">
            Total audio: {Math.round(totalAudioSeconds / 60)} min
          </p>
        )}
      </section>

      <section className="track-form-section">
        <div className="track-form-section-head">
          <h2>Available soundworks</h2>
          <span className="track-count">{available.length} available</span>
        </div>
        {available.length === 0 ? (
          <p className="track-empty">All soundworks are in this track.</p>
        ) : (
          <ul className="track-available">
            {available.map((s) => (
              <li key={s.id}>
                <span className="track-available-number">
                  {s.sound_number}
                </span>
                <span className="track-available-title">{s.title}</span>
                <button
                  className="btn btn-blue"
                  type="button"
                  onClick={() => setSelectedIds((prev) => [...prev, s.id])}
                >
                  + Add
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && <p className="error">{error}</p>}
      <div className="track-form-actions">
        <button className="btn btn-blue" type="submit" disabled={saving}>
          {saving ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
};
