import { useNavigate } from "react-router";
import { SoundworkForm } from "../componenten/Forms/SoundworkForm";
import { BackButton } from "../componenten/Layout/BackButton";
import { addSoundwork } from "../api/soundworks";

export const AddSoundwork = () => {
  const navigate = useNavigate();

  return (
    <div className="form-page form-page--grey">
      <div className="form-page-inner form-page-inner--narrow">
        <div className="form-page-head">
          <BackButton />
          <h1>Add soundwork</h1>
        </div>
        <SoundworkForm
          submitLabel="Add soundwork"
          onSubmit={async (values) => {
            await addSoundwork(values);
            navigate("/");
          }}
        />
      </div>
    </div>
  );
};
