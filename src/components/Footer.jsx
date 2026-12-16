import React from 'react';
import { INSTAGRAM_URL, whatsappUrl } from '../lib/contact';
import { Link } from '../lib/router';

export default function Footer() {
  const whatsappHref = whatsappUrl();

  return (
    <footer className="omri-footer">
      <div className="footer-container">
        {/* Top 3-Column Navigation */}
        <div className="footer-columns-grid">
          {/* Column 1: Omri */}
          <div className="footer-column">
            <h4 className="footer-col-title">Omri</h4>
            <ul className="footer-links">
              <li><Link to="/">Inicio</Link></li>
              <li><Link to="/mapa-del-sitio">Explorar catálogo</Link></li>
            </ul>
          </div>

          {/* Column 2: Productos */}
          <div className="footer-column">
            <h4 className="footer-col-title">Productos</h4>
            <ul className="footer-links">
              <li><Link to="/casio">Casio</Link></li>
              <li><Link to="/cubitt">Cubitt</Link></li>
              <li><Link to="/omri">Omri</Link></li>
            </ul>
          </div>

          {/* Column 3: Asistencia */}
          <div className="footer-column">
            <h4 className="footer-col-title">Asistencia</h4>
            <ul className="footer-links">
              <li>
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                  WhatsApp
                </a>
              </li>
              <li>
                <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
                  Instagram
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Legal & Copyright Line */}
        <div className="footer-legal-bar">
          <p className="legal-copy">©2026 Omri. Reservados todos los derechos</p>
          <span className="legal-divider" aria-hidden="true">|</span>
          <nav className="legal-links" aria-label="Legal">
            <Link to="/mapa-del-sitio">Mapa del sitio</Link>
          </nav>
        </div>

        {/* Massive Omri Black Logo at the bottom */}
        <div className="footer-brand-logo-wrapper">
          <img
            src="/logo-negro-omri.png"
            alt="Omri"
            className="footer-giant-logo"
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>
    </footer>
  );
}
