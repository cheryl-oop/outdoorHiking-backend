import { useNavigate } from "react-router";
import { SoundworkForm } from "../componenten/Forms/SoundworkForm";
import { BackButton } from "../componenten/Layout/BackButton";
import { addSoundwork } from "../api/soundworks";

export const AddSoundwork = () => {
  const navigate = useNavigate();

  return (
    <div className="form-page">
      <div className="form-page-inner">
        <div className="form-page-head">
          <BackButton />
          <h1>Geluid toevoegen</h1>
        </div>
        <SoundworkForm
          submitLabel="Geluid toevoegen"
          onSubmit={async (values) => {
            await addSoundwork(values);
            navigate("/");
          }}
        />
      </div>
    </div>
  );
};
