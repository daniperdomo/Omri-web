import React from 'react';
import SnapCarousel from './SnapCarousel';

const DROPS = [
  {
    id: 1,
    title: 'Omri Urban Techwear',
    image: '/drop1_lifestyle.png',
    url: '#drop-techwear'
  },
  {
    id: 2,
    title: 'Aura X1 Titanium',
    image: '/drop2_phone.png',
    url: '#drop-aura'
  },
  {
    id: 3,
    title: 'Omri Buds Pro 2',
    image: '/drop3_earbuds.png',
    url: '#drop-buds'
  },
  {
    id: 4,
    title: 'Omri Soundbeam Max',
    image: '/drop4_speaker.png',
    url: '#drop-speaker'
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
