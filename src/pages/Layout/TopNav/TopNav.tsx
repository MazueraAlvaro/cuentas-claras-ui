import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../../stores/auth.store";

interface TopNavProps {
  onToggle: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({ onToggle }) => {
  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <nav className="sb-topnav navbar navbar-expand navbar-dark bg-dark">
      <button
        className="btn btn-link btn-sm me-2 ms-3"
        id="sidebarToggle"
        onClick={onToggle}
      >
        <i className="fas fa-bars"></i>
      </button>
      <a className="navbar-brand" href="/">
        Cuentas Claras
      </a>
      <ul className="navbar-nav ms-auto me-3">
        <li className="nav-item dropdown">
          <a
            className="nav-link dropdown-toggle"
            href="#"
            id="navbarDropdown"
            role="button"
            data-bs-toggle="dropdown"
            aria-expanded="false"
          >
            <i className="fas fa-user fa-fw me-1"></i>
            <span className="d-none d-md-inline">{user?.name}</span>
          </a>
          <ul className="dropdown-menu dropdown-menu-end" aria-labelledby="navbarDropdown">
            <li>
              <button className="dropdown-item text-danger" onClick={handleLogout}>
                <i className="fas fa-right-from-bracket me-2"></i>
                Cerrar sesión
              </button>
            </li>
          </ul>
        </li>
      </ul>
    </nav>
  );
};
