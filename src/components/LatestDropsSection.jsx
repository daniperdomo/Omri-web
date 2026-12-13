import React from 'react';
import SnapCarousel from './SnapCarousel';
import { Link } from '../lib/router';

const DROPS = [
  {
    id: 1,
    title: 'Cargador Rápido Omri 25w',
    image: '/recienllegado-omri.webp',
    url: '/producto/cargador-rapido-25w-omri'
  },
  {
    id: 2,
    title: 'Cubitt Coffee Mug',
    image: '/CT-COF9E-4.webp',
    url: '/producto/coffee-mug'
  },
  {
    id: 3,
    title: 'Cubitt Hero',
    image: '/CTHR-1-3.webp',
    url: '/producto/cubitt-hero-gen-4'
  },
  {
    id: 4,
    title: 'Reloj G-shock correa de Resina GA-B2100BEG-1A',
    image: '/GA-B2100BEG-1A_square.jpg.avif',
    url: '/producto/GA-B2100BEG-1A'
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
          <Link to="/casio" className="drops-cta">Explorar catálogo</Link>
        </div>

        <SnapCarousel showArrows trackClassName="drops-grid" label="Últimos lanzamientos">
          {DROPS.map((drop) => (
            <Link key={drop.id} to={drop.url} className="drop-card">
              <div className="drop-img-box">
                <img
                  src={drop.image}
                  alt={drop.title}
                  className="drop-img"
                  loading="lazy"
                  decoding="async"
                />
                <h3 className="drop-title">{drop.title}</h3>
              </div>
            </Link>
          ))}
        </SnapCarousel>
      </div>
    </section>
  );
}
