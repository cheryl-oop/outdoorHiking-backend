import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { getSoundwork, updateSoundwork } from "../api/soundworks";
import type { Soundwork } from "../types/Soundwork";
import { SoundworkForm } from "../componenten/Forms/SoundworkForm";
import { BackButton } from "../componenten/Layout/BackButton";
import { deleteAudio } from "../api/storage";

export const EditSoundwork = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [soundwork, setSoundwork] = useState<Soundwork | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    getSoundwork(id)
      .then(setSoundwork)
      .catch((err: Error) => setError(err.message));
  }, [id]);

  if (error) return <p className="error">{error}</p>;
  if (!soundwork) return <p>Laden...</p>;

  return (
    <div className="form-page">
      <div className="form-page-inner">
        <div className="form-page-head">
          <BackButton />
          <h1>Geluid bewerken</h1>
        </div>
        <SoundworkForm
          initial={soundwork}
          submitLabel="Wijzigingen opslaan"
          onSubmit={async (values) => {
            await updateSoundwork(soundwork.id, values);
            if (values.audio_url !== soundwork.audio_url) {
              await deleteAudio(soundwork.audio_url).catch(() => {});
            }
            navigate("/");
          }}
        />
      </div>
    </div>
  );
};
