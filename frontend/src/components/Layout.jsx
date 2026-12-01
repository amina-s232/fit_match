import { NavLink, Outlet } from "react-router-dom";

import { useAuth } from "../auth-context.js";

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <strong className="brand">FitMatch</strong>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Find my size
          </NavLink>
          <NavLink to="/profile">My measurements</NavLink>
          <NavLink to="/history">History</NavLink>
        </nav>
        <div className="account">
          <span className="muted">{user.email}</span>
          <button type="button" className="link-button" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <main id="main" className="narrow">
        <Outlet />
      </main>
    </>
  );
}
