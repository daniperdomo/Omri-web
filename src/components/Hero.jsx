import React from 'react';
import { Link } from '../lib/router';

const HERO_PRIMARY = {
  title: 'Clásicos de siempre.',
  cta: 'EXPLORAR CASIO',
  to: '/casio',
  image: '/slide4-hero.webp',
  alt: 'Colección de relojes Casio Vintage en acero inoxidable y resina negra',
};

export default function Hero() {
  return (
    <section className="hero-editorial" aria-label="Colección destacada Omri">
      <div className="hero-editorial__container">
        <Link to={HERO_PRIMARY.to} className="hero-tile hero-tile--primary hero-tile--light">
          <img
            src={HERO_PRIMARY.image}
            alt={HERO_PRIMARY.alt}
            className="hero-tile__img"
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
          <div className="hero-tile__content">
            <h1 className="hero-tile__title">{HERO_PRIMARY.title}</h1>
            <span className="hero-tile__link">{HERO_PRIMARY.cta}</span>
          </div>
        </Link>
      </div>
    </section>
  );
}
