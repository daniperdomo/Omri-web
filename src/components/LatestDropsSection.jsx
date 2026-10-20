import React from 'react';
import SnapCarousel from './SnapCarousel';

const DROPS = [
  {
    id: 1,
    title: 'Cargador Rápido Omri 25w',
    image: '/recienllegado-omri.jpg',
    url: '/omri/cargadores'
  },
  {
    id: 2,
    title: 'Cubitt Coffee Mug',
    image: '/CT-COF9E-4.webp',
    url: '/cubitt/termos'
  },
  {
    id: 3,
    title: 'Cubitt Hero',
    image: '/CTHR-1-3.webp',
    url: '#drop-cubitt-hero'
  },
  {
    id: 4,
    title: 'Reloj G-shock correa de Resina GA-B2100BEG-1A',
    image: '/GA-B2100BEG-1A_square.jpg.avif',
    url: '#drop-ga-b2100'
  }
];

export default function LatestDropsSection() {
  return (
    <section className="drops-section">
      <div className="drops-container">
        <div className="drops-header drops-intro">
          <p className="drops-kicker">Últimos lanzamientos</p>
          <h2 className="drops-section-title">Recién llegados.</h2>
          <p className="drops-lead">
            Una selección nueva de Casio, Cubitt y Omri. Relojes, audio y tecnología pensados para acompañarte todos los días.
          </p>
          <a href="#casio" className="drops-cta">Explorar catálogo</a>
        </div>

        <SnapCarousel showArrows trackClassName="drops-grid" label="Últimos lanzamientos">
          {DROPS.map((drop) => (
            <a key={drop.id} href={drop.url} className="drop-card">
              <div className="drop-img-box">
                <img
                  src={drop.image}
                  alt={drop.title}
                  className="drop-img"
                />
                <h3 className="drop-title">{drop.title}</h3>
              </div>
            </a>
          ))}
        </SnapCarousel>
      </div>
    </section>
  );
}
