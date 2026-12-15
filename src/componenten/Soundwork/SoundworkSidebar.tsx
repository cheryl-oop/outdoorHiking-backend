import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { Soundwork } from "../../types/Soundwork";
import type { SelectedTrack } from "../../types/Track";
import TracksList from "../Track/TracksList";

type Props = {
  soundworks: Soundwork[];
  loading: boolean;
  error: string;
  selectedId: string | null;
  selectedTrackId: string | null;
  onSelect: (id: string) => void;
  onSelectTrack: (track: SelectedTrack) => void;
  onDelete: (sw: Soundwork) => void;
  onDeleteTrack: (id: string) => void;
};

const PREVIEW_COUNT = 3;

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return `${m}:${s}`;
}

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

const RadiusIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="3" />
    <circle cx="12" cy="12" r="9" />
  </svg>
);

export const SoundworkSidebar = ({
  soundworks,
  loading,
  error,
  selectedId,
  selectedTrackId,
  onSelect,
  onSelectTrack,
  onDelete,
  onDeleteTrack,
}: Props) => {
  const [showAll, setShowAll] = useState(false);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  // A selected pin outside the preview always shows all cards
  const selectedIndex = soundworks.findIndex((sw) => sw.id === selectedId);
  const mustShowAll = selectedIndex >= PREVIEW_COUNT;
  const expanded = showAll || mustShowAll;

  // Scroll the selected card into view
  useEffect(() => {
    if (!selectedId) return;
    cardRefs.current[selectedId]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [selectedId, expanded]);

  const visible = expanded ? soundworks : soundworks.slice(0, PREVIEW_COUNT);

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <h2>Soundworks</h2>
        <Link className="btn btn-blue" to="/soundworks/add">
          + Add Soundwork
        </Link>
      </div>

      {error && <p className="error">{error}</p>}
      {loading && <p>Loading...</p>}
      {!loading && soundworks.length === 0 && <p>No soundworks yet.</p>}

      {soundworks.length > 0 && (
        <div className="sw-list">
          {visible.map((sw) => {
            const selected = sw.id === selectedId;
            return (
              <article
                key={sw.id}
                ref={(el) => {
                  cardRefs.current[sw.id] = el;
                }}
                className={`sw-card${selected ? " selected" : ""}`}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(sw.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(sw.id);
                  }
                }}
              >
                <div className="sw-card-top">
                  <div className="sw-card-title">
                    <span className="sw-number">{sw.sound_number}</span>
                    <h3 className="sw-title">{sw.title}</h3>
                  </div>
                  <div className="sw-card-meta">
                    <span className="sw-meta">
                      <ClockIcon />
                      {formatDuration(sw.duration_s)}
                    </span>
                    <span className="sw-meta">
                      <RadiusIcon />
                      {sw.radius_m}m
                    </span>
                  </div>
                </div>
                {sw.artist && <p className="sw-artist">{sw.artist}</p>}
                <p className="sw-location">
                  Location: {sw.lat.toFixed(4)}, {sw.lng.toFixed(4)}
                </p>
                {selected && (
                  <div className="sw-actions">
                    <Link
                      className="btn btn-dark"
                      to={`/soundworks/${sw.id}/edit`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      Edit
                    </Link>
                    <button
                      className="btn btn-red"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(sw);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </article>
            );
          })}

          {!mustShowAll && soundworks.length > PREVIEW_COUNT && (
            <button
              className="see-all"
              onClick={() => setShowAll((v) => !v)}
            >
              {showAll ? "Show less" : "See all"}
            </button>
          )}
        </div>
      )}

      <TracksList
        selectedTrackId={selectedTrackId}
        onSelectTrack={onSelectTrack}
        onDeleteTrack={onDeleteTrack}
      />
    </aside>
  );
};
