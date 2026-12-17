import { useState } from "react";
import type { SoundworkInput } from "../../api/soundworks";
import {
  validateMp3,
  getAudioDuration,
  uploadAudio,
  deleteAudio,
} from "../../api/storage";

type Props = {
  initial?: SoundworkInput;
  submitLabel: string;
  onSubmit: (values: SoundworkInput) => Promise<void>;
};

export const SoundworkForm = ({ initial, submitLabel, onSubmit }: Props) => {
  const [sound_number, setsound_number] = useState(initial?.sound_number ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [artist, setArtist] = useState(initial?.artist ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [lat, setLat] = useState(String(initial?.lat ?? ""));
  const [lng, setLng] = useState(String(initial?.lng ?? ""));
  const [radius, setRadius] = useState(String(initial?.radius_m ?? 30));
  const [description, setDescription] = useState(initial?.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  return (
    <div className="form-container">
      <form
        className="form-card"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");

          if (file) {
            const problem = validateMp3(file);
            if (problem) return setError(problem);
          }

          setSaving(true);
          let uploadedUrl: string | null = null;

          try {
            let audioUrl = initial?.audio_url ?? "";
            let duration = initial?.duration_s ?? 0;

            if (file) {
              duration = await getAudioDuration(file);
              uploadedUrl = await uploadAudio(file);
              audioUrl = uploadedUrl;
            }

            await onSubmit({
              sound_number: Number(sound_number),
              title,
              artist: artist || null,
              audio_url: audioUrl,
              duration_s: duration,
              lat: Number(lat),
              lng: Number(lng),
              radius_m: Number(radius),
              description: description || null,
              image_url: initial?.image_url ?? null,
            });
          } catch (err) {
            // saving failed: don't leave the freshly uploaded file orphaned
            if (uploadedUrl) await deleteAudio(uploadedUrl).catch(() => {});
            setError(
              err instanceof Error ? err.message : "Er is iets misgegaan",
            );
            setSaving(false);
          }
        }}
      >
        <section className="form-section">
          <h2>Details van het geluid</h2>
          <div className="form-grid">
            <label className="field">
              <span>Nummer van het geluid</span>
              <input
                type="number"
                placeholder="bijv. 1"
                value={sound_number}
                onChange={(e) => setsound_number(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Titel</span>
              <input
                placeholder="bijv. Vogelzang"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </label>
            <label className="field field--wide">
              <span>Artiest</span>
              <input
                placeholder="Optioneel"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
              />
            </label>
            <label className="field field--wide">
              <span>Beschrijving (optioneel)</span>
              <textarea
                placeholder="Korte beschrijving van het geluid"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
          </div>
        </section>

        <section className="form-section">
          <h2>Audio</h2>
          <div className="form-grid">
            <label className="field field--wide">
              <span>
                MP3-bestand{" "}
                {initial && "(laat leeg om het huidige bestand te houden)"}
              </span>
              <input
                type="file"
                accept=".mp3,audio/mpeg"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                required={!initial}
              />
            </label>
            {initial && (
              <div className="field field--wide">
                <span>Huidig bestand</span>
                <audio controls src={initial.audio_url}>
                  Je browser ondersteunt geen audio.
                </audio>
              </div>
            )}
          </div>
        </section>

        <section className="form-section">
          <h2>Locatie</h2>
          <div className="form-grid">
            <label className="field">
              <span>Breedtegraad</span>
              <input
                type="number"
                step="any"
                placeholder="e.g. 51.18174"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Lengtegraad</span>
              <input
                type="number"
                step="any"
                placeholder="e.g. 4.40356"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Straal (meter)</span>
              <input
                type="number"
                placeholder="bijv. 30"
                value={radius}
                onChange={(e) => setRadius(e.target.value)}
                required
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
    </div>
  );
};
