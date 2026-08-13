import React from 'react';

const DROPS = [
  {
    id: 1,
    title: 'OMRI URBAN TECHWEAR',
    desc: 'Diseñado para acompañarte en cada movimiento de tu día con máxima comodidad y estilo.',
    image: '/drop1_lifestyle.png',
    linkText: 'COMPRAR AHORA',
    url: '#drop-techwear'
  },
  {
    id: 2,
    title: 'AURA X1 TITANIUM',
    desc: 'El flagship de última generación en titanio pulido con cámara profesional de 50MP.',
    image: '/drop2_phone.png',
    linkText: 'COMPRAR AHORA',
    url: '#drop-aura'
  },
  {
    id: 3,
    title: 'OMRI BUDS PRO 2',
    desc: 'Audio espacial de alta fidelidad con cancelación de ruido activa inteligente de 45dB.',
    image: '/drop3_earbuds.png',
    linkText: 'COMPRAR AHORA',
    url: '#drop-buds'
  },
  {
    id: 4,
    title: 'OMRI SOUNDBEAM MAX',
    desc: 'Bocina portatil prémium resistente al agua con batería de 24 horas y sonido 360°.',
    image: '/drop4_speaker.png',
    linkText: 'COMPRAR AHORA',
    url: '#drop-speaker'
  }
];

export default function LatestDropsSection() {
  return (
    <section className="drops-section">
      {/* Background SVG decorative concentric outline lines in OMRI cream tone */}
      <div className="drops-bg-rings" aria-hidden="true">
        <svg viewBox="0 0 1200 800" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="600" cy="220" r="220" stroke="rgba(232, 220, 181, 0.45)" strokeWidth="1.5" fill="none" />
          <circle cx="600" cy="220" r="380" stroke="rgba(232, 220, 181, 0.3)" strokeWidth="1.5" fill="none" />
          <circle cx="600" cy="220" r="560" stroke="rgba(232, 220, 181, 0.2)" strokeWidth="1.5" fill="none" />
          <circle cx="600" cy="220" r="740" stroke="rgba(232, 220, 181, 0.1)" strokeWidth="1.5" fill="none" />
        </svg>
      </div>

      <div className="drops-container">
        {/* Section Header */}
        <div className="drops-header">
          <h2 className="drops-section-title">ÚLTIMOS LANZAMIENTOS</h2>
        </div>

        {/* 4-Column Drop Cards Grid */}
        <div className="drops-grid">
          {DROPS.map((drop) => (
            <div key={drop.id} className="drop-card">
              <div className="drop-img-box">
                <img
                  src={drop.image}
                  alt={drop.title}
                  className="drop-img"
                />
              </div>
              <div className="drop-info">
                <h3 className="drop-title">{drop.title}</h3>
                <p className="drop-desc">{drop.desc}</p>
                <a href={drop.url} className="drop-link">
                  <span>{drop.linkText}</span>
                  <span className="omri-bar"></span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
