import React from 'react';

export default function ShowcaseSection() {
  return (
    <section className="showcase-section">
      {/* Background SVG decorative concentric outline lines in OMRI cream tone */}
      <div className="showcase-bg-rings" aria-hidden="true">
        <svg viewBox="0 0 1200 800" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="600" cy="220" r="180" stroke="rgba(232, 220, 181, 0.5)" strokeWidth="1.5" fill="none" />
          <circle cx="600" cy="220" r="320" stroke="rgba(232, 220, 181, 0.4)" strokeWidth="1.5" fill="none" />
          <circle cx="600" cy="220" r="480" stroke="rgba(232, 220, 181, 0.3)" strokeWidth="1.5" fill="none" />
          <circle cx="600" cy="220" r="640" stroke="rgba(232, 220, 181, 0.2)" strokeWidth="1.5" fill="none" />
          <circle cx="600" cy="220" r="800" stroke="rgba(232, 220, 181, 0.12)" strokeWidth="1.5" fill="none" />
        </svg>
      </div>

      <div className="showcase-container">
        <div className="showcase-grid">
          {/* Card 1: OMRI Brand - Cargador OMRI */}
          <div className="showcase-card showcase-card-large">
            <div className="showcase-img-box">
              <img
                src="/omri_charger.png"
                alt="Cargador OMRI 3-en-1"
                className="showcase-img"
              />
            </div>
            <div className="showcase-info">
              <h2 className="showcase-title">Carga magnética. Omri Power.</h2>
              <p className="showcase-desc">
                Diseño minimalista y ultracompacto para alimentar todo tu ecosistema de dispositivos a la máxima velocidad sin cables.
              </p>
              <a href="#omri-charger" className="showcase-link">
                <span>DESCUBRIR OMRI CHARGER</span>
                <span className="omri-bar"></span>
              </a>
            </div>
          </div>

          {/* Card 2: CASIO Brand - G-SHOCK */}
          <div className="showcase-card showcase-card-middle">
            <div className="showcase-img-box showcase-img-box-square">
              <img
                src="/gshock.png"
                alt="Reloj Casio G-SHOCK"
                className="showcase-img"
              />
            </div>
            <div className="showcase-info">
              <h3 className="showcase-title">
                Resistencia legendaria.<br />Casio G-SHOCK.
              </h3>
              <p className="showcase-desc">
                Estructura de carbono de alta durabilidad con el icónico diseño octogonal y precisión inigualable.
              </p>
              <a href="#casio-gshock" className="showcase-link">
                <span>EXPLORAR CASIO G-SHOCK</span>
                <span className="omri-bar"></span>
              </a>
            </div>
          </div>

          {/* Card 3: CUBITT Brand - Reloj Viva Pro 2 */}
          <div className="showcase-card showcase-card-right">
            <div className="showcase-img-box showcase-img-box-pop">
              <img
                src="/vivap2.png"
                alt="Smartwatch Cubitt Viva Pro 2"
                className="showcase-img"
              />
            </div>
            <div className="showcase-info">
              <h3 className="showcase-title">Tu vida en movimiento. Viva Pro 2.</h3>
              <p className="showcase-desc">
                Monitoreo de salud continuo, pantalla AMOLED ultra brillante y más de 60 modos deportivos para tu día a día.
              </p>
              <a href="#cubitt-vivapro2" className="showcase-link">
                <span>CONOCER VIVA PRO 2</span>
                <span className="omri-bar"></span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
