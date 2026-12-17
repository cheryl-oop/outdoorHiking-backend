import { Link } from "react-router";

export const BackButton = () => {
  return (
    <Link className="btn btn-blue back-link" to="/">
      ← Terug naar dashboard
    </Link>
  );
};
