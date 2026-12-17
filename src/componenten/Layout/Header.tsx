import { Link, useNavigate } from "react-router";
import { supabase } from "../../supabaseClient";

export const Header = () => {
  const navigate = useNavigate();

  async function logout() {
    await supabase.auth.signOut();
    navigate("/login");
  }
  return (
    <header>
      <h1>Dashboard</h1>
      <div className="header-actions">
        <Link className="btn btn-blue" to="/soundworks/add">
          + Geluid toevoegen
        </Link>
        <Link className="btn btn-blue" to="/tracks/new">
          + Wandeling toevoegen
        </Link>
        <Link className="logout" to="/login" onClick={logout}>
          Uitloggen
        </Link>
      </div>
    </header>
  );
};
