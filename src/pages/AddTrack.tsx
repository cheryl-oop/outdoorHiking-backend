import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TrackForm } from "../componenten/Forms/TrackForm";
import { BackButton } from "../componenten/Layout/BackButton";
import { addTrack } from "../api/tracks";
import { getSoundworks } from "../api/soundworks";
import type { Soundwork } from "../types/Soundwork";

export const AddTrack = () => {
  const navigate = useNavigate();
  const [soundworks, setSoundworks] = useState<Soundwork[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getSoundworks()
      .then(setSoundworks)
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!soundworks) return <p>Laden...</p>;

  return (
    <div className="form-page">
      <div className="form-page-inner">
        <div className="form-page-head">
          <BackButton />
          <h1>Wandeling toevoegen</h1>
        </div>
        <TrackForm
          allSoundworks={soundworks}
          submitLabel="Wandeling toevoegen"
          onSubmit={async (values, soundworkIds) => {
            await addTrack(values, soundworkIds);
            navigate("/");
          }}
        />
      </div>
    </div>
  );
};
