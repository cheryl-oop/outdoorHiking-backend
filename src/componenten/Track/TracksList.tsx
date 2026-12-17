import { useEffect, useState } from "react";
import { Link } from "react-router";
import { getTracksWithSoundworks, deleteTrack } from "../../api/tracks";
import type { TrackWithSoundworks } from "../../api/tracks";
import type { SelectedTrack, Track } from "../../types/Track";

type Props = {
  selectedTrackId: string | null;
  onSelectTrack: (track: SelectedTrack) => void;
  onDeleteTrack: (id: string) => void;
};

const PREVIEW_COUNT = 3;

const DISTANCE_LABELS: Record<Track["distance"], string> = {
  short: "Kort",
  medium: "Gemiddeld",
  long: "Lang",
};

const ClockIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" strokeLinecap="round" />
  </svg>
);

export default function TracksList({
  selectedTrackId,
  onSelectTrack,
  onDeleteTrack,
}: Props) {
  const [tracks, setTracks] = useState<TrackWithSoundworks[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    getTracksWithSoundworks()
      .then(setTracks)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(track: TrackWithSoundworks) {
    if (!confirm(`"${track.name}" verwijderen?`)) return;
    try {
      await deleteTrack(track.id);
      setTracks((prev) => prev.filter((t) => t.id !== track.id));
      onDeleteTrack(track.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verwijderen mislukt");
    }
  }

  function selectTrack(t: TrackWithSoundworks) {
    onSelectTrack({
      id: t.id,
      soundworkIds: t.soundworkIds,
      routeGeometry: t.route_geometry ?? null,
    });
  }

  const visible = showAll ? tracks : tracks.slice(0, PREVIEW_COUNT);

  return (
    <section className="sidebar-tracks">
      <div className="sidebar-head">
        <h2>Wandelingen</h2>
      </div>

      {error && <p className="error">{error}</p>}
      {loading && <p>Laden...</p>}
      {!loading && tracks.length === 0 && <p>Nog geen wandelingen.</p>}

      {tracks.length > 0 && (
        <div className="sw-list">
          {visible.map((t) => {
            const selected = t.id === selectedTrackId;
            return (
              <article
                key={t.id}
                className={`sw-card${selected ? " selected" : ""}`}
                role="button"
                tabIndex={0}
                onClick={() => selectTrack(t)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectTrack(t);
                  }
                }}
              >
                <div className="sw-card-top">
                  <div className="sw-card-title">
                    <h3 className="sw-title">{t.name}</h3>
                  </div>
                  <div className="sw-card-meta">
                    <span className="sw-meta">
                      <ClockIcon />
                      {t.duration_min} min
                    </span>
                    <span className="sw-meta sw-distance">
                      {DISTANCE_LABELS[t.distance]}
                    </span>
                  </div>
                </div>
                {t.description && (
                  <p className="sw-artist">{t.description}</p>
                )}
                <div className="track-card-bottom">
                  <p className="sw-location">
                    Geluiden: {t.soundworkCount}
                  </p>
                  {selected && (
                    <div className="sw-actions">
                      <Link
                        className="btn btn-dark"
                        to={`/tracks/${t.id}/edit`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        Bewerken
                      </Link>
                      <button
                        className="btn btn-red"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(t);
                        }}
                      >
                        Verwijderen
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}

          {tracks.length > PREVIEW_COUNT && (
            <button
              className="see-all"
              onClick={() => setShowAll((v) => !v)}
            >
              {showAll ? "Minder tonen" : "Alles tonen"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
