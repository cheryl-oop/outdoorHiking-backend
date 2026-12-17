import { useCallback, useEffect, useState } from "react";
import { Header } from "../componenten/Layout/Header";
import { SoundworkSidebar } from "../componenten/Soundwork/SoundworkSidebar";
import { SoundworkMap } from "../componenten/Soundwork/SoundworkMap";
import { getSoundworks, deleteSoundwork } from "../api/soundworks";
import { deleteAudio } from "../api/storage";
import type { Soundwork } from "../types/Soundwork";
import type { SelectedTrack } from "../types/Track";
import "../styles/pages/Dashboard.css";

export const Homepage = () => {
  const [soundworks, setSoundworks] = useState<Soundwork[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<SelectedTrack | null>(
    null,
  );
  const [focusTick, setFocusTick] = useState(0);

  useEffect(() => {
    getSoundworks()
      .then(setSoundworks)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSelect = useCallback((id: string) => {
    setSelectedId(id);
    setSelectedTrack(null);
    setFocusTick((t) => t + 1);
  }, []);

  const handleSelectTrack = useCallback((track: SelectedTrack) => {
    setSelectedTrack(track);
    setSelectedId(null);
    setFocusTick((t) => t + 1);
  }, []);

  const handleDeleteTrack = useCallback((id: string) => {
    setSelectedTrack((prev) => (prev?.id === id ? null : prev));
  }, []);

  async function handleDelete(sw: Soundwork) {
    if (!confirm(`"${sw.title}" verwijderen?`)) return;
    try {
      await deleteSoundwork(sw.id);
      await deleteAudio(sw.audio_url).catch(() => {});
      setSoundworks((prev) => prev.filter((s) => s.id !== sw.id));
      setSelectedId((prev) => (prev === sw.id ? null : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verwijderen mislukt");
    }
  }

  return (
    <>
      <Header />
      <div className="dashboard-layout">
        <SoundworkSidebar
          soundworks={soundworks}
          loading={loading}
          error={error}
          selectedId={selectedId}
          selectedTrackId={selectedTrack?.id ?? null}
          onSelect={handleSelect}
          onSelectTrack={handleSelectTrack}
          onDelete={handleDelete}
          onDeleteTrack={handleDeleteTrack}
        />
        <main className="map-pane">
          <SoundworkMap
            soundworks={soundworks}
            selectedId={selectedId}
            selectedTrack={selectedTrack}
            focusTick={focusTick}
            onSelect={handleSelect}
          />
        </main>
      </div>
    </>
  );
};
