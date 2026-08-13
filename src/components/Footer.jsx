import React from 'react';

export default function Footer() {
  return (
    <footer className="omri-footer">
      <div className="footer-container">
        {/* Top 3-Column Navigation */}
        <div className="footer-columns-grid">
          {/* Column 1: Omri */}
          <div className="footer-column">
            <h4 className="footer-col-title">Omri</h4>
            <ul className="footer-links">
              <li><a href="#historia">Nuestra historia</a></li>
              <li><a href="#empleo">Empleo</a></li>
              <li><a href="#inversores">Inversores</a></li>
              <li><a href="#prensa">Prensa & Noticias</a></li>
              <li><a href="#sostenibilidad">Sostenibilidad</a></li>
              <li><a href="#accesibilidad">Accesibilidad</a></li>
            </ul>
          </div>

          {/* Column 2: Productos */}
          <div className="footer-column">
            <h4 className="footer-col-title">Productos</h4>
            <ul className="footer-links">
              <li><a href="#wearables">Relojes & Wearables</a></li>
              <li><a href="#mobiles">Teléfonos Móviles</a></li>
              <li><a href="#cargadores">Carga Inalámbrica</a></li>
              <li><a href="#audio">Audio & Bocinas</a></li>
              <li><a href="#hogar">Hogar Inteligente</a></li>
              <li><a href="#accesorios">Accesorios</a></li>
            </ul>
          </div>

          {/* Column 3: Asistencia */}
          <div className="footer-column">
            <h4 className="footer-col-title">Asistencia</h4>
            <ul className="footer-links">
              <li><a href="#soporte">Centro de Ayuda</a></li>
              <li><a href="#pedidos">Seguimiento de tu pedido</a></li>
              <li><a href="#garantia">Garantía & Devoluciones</a></li>
              <li><a href="#contacto">Contáctanos</a></li>
              <li><a href="#empresas">Asistencia para empresas</a></li>
            </ul>
          </div>
        </div>

        {/* Legal & Copyright Line */}
        <div className="footer-legal-bar">
          <div className="legal-left">
            <span>©2026 Omri. Reservados todos los derechos</span>
            <span className="legal-divider">|</span>
            <a href="#terminos">Términos de uso</a>
            <span className="legal-divider">|</span>
            <a href="#privacidad">Política de privacidad</a>
            <span className="legal-divider">|</span>
            <a href="#mapa">Mapa del sitio</a>
          </div>
          <div className="legal-right">
            <span>ID de soporte: omri-ae0c986aacd43449</span>
          </div>
        </div>

        {/* Massive Omri Black Logo at the bottom */}
        <div className="footer-brand-logo-wrapper">
          <img
            src="/logo-negro-omri.png"
            alt="Omri"
            className="footer-giant-logo"
          />
        </div>
      </div>
    </footer>
  );
}
