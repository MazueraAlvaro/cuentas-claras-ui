import React from "react";
import { Link } from "react-router-dom";

interface SideNavProps {
  onLinkClick: () => void;
}

export const SideNav: React.FC<SideNavProps> = ({ onLinkClick }) => {
  return (
    <div id="layoutSidenav_nav">
      <nav
        className="sb-sidenav accordion sb-sidenav-dark"
        id="sidenavAccordion"
      >
        <div className="sb-sidenav-menu">
          <div className="nav">
            <div className="sb-sidenav-menu-heading">PANEL PRINCIPAL</div>
            <Link className="nav-link" to="/" onClick={onLinkClick}>
              <div className="sb-nav-link-icon">
                <i className="fas fa-tachometer-alt"></i>
              </div>
              Inicio
            </Link>
            <Link className="nav-link" to="/budget" onClick={onLinkClick}>
              <div className="sb-nav-link-icon">
                <i className="fas fa-chart-line"></i>
              </div>
              Presupuesto
            </Link>
            <Link className="nav-link" to="/transactions" onClick={onLinkClick}>
              <div className="sb-nav-link-icon">
                <i className="fas fa-money-bill-transfer"></i>
              </div>
              Transacciones
            </Link>
            <div className="sb-sidenav-menu-heading">ADMIN</div>
            <Link className="nav-link" to="/expenses" onClick={onLinkClick}>
              <div className="sb-nav-link-icon">
                <i className="fas fa-money-check-dollar"></i>
              </div>
              Gastos
            </Link>
            <Link className="nav-link" to="/incomes" onClick={onLinkClick}>
              <div className="sb-nav-link-icon">
                <i className="fas fa-hand-holding-dollar"></i>
              </div>
              Ingresos
            </Link>
            <Link className="nav-link" to="/tarjetas" onClick={onLinkClick}>
              <div className="sb-nav-link-icon">
                <i className="fas fa-credit-card"></i>
              </div>
              Tarjetas
            </Link>
            <Link className="nav-link" to="/ajustes" onClick={onLinkClick}>
              <div className="sb-nav-link-icon">
                <i className="fas fa-gear"></i>
              </div>
              Ajustes
            </Link>
            <div className="sb-sidenav-menu-heading">INFO</div>
            <Link className="nav-link" to="/accumulated" onClick={onLinkClick}>
              <div className="sb-nav-link-icon">
                <i className="fas fa-chart-simple"></i>
              </div>
              Acumulados
            </Link>
          </div>
        </div>
        <div className="sb-sidenav-footer">
          <div className="small">Powered By</div>
          @mazueraalvaro
        </div>
      </nav>
    </div>
  );
};
