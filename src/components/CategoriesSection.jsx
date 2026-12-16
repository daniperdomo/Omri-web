import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { normalizeText, useCatalog } from '../lib/catalog';
import { Link, catalogPath } from '../lib/router';

const MOBILE_QUERY = '(max-width: 768px)';

// Orden en filas: izquierda → derecha, luego segunda fila.
const CATEGORIES = [
  { id: 'g-shock', name: 'G-SHOCK', brand: 'casio', categories: ['G-SHOCK'], image: '/DW-5600UHR-1.webp', compact: true },
  { id: 'vintage', name: 'Vintage', brand: 'casio', categories: ['Vintage'], image: '/A158WA-1.webp', compact: true },
  { id: 'edifice', name: 'Edifice', brand: 'casio', categories: ['Edifice'], image: '/EFR-539D-1AV_Seq1.webp', compact: true },
  { id: 'smartwatches', name: 'Smartwatches', brand: 'cubitt', categories: ['Smartwatches'], image: '/CT-VIVAP25.webp', compact: true },
  { id: 'termos', name: 'Termos', brand: 'cubitt', categories: ['Termos', 'Hidratación'], image: '/CTHB2400M-33.webp', compact: true },
  { id: 'difusores', name: 'Difusores', brand: 'omri', categories: ['Difusores', 'Hogar', 'Lifestyle'], image: '/omri_diffuser_v2.webp', compact: true },
  { id: 'cargadores', name: 'Cargadores', brand: 'omri', categories: ['Cargadores', 'Energía'], image: '/om-25ports.webp' },
  { id: 'cables', name: 'Cables', brand: 'omri', categories: ['Cables', 'Energía'], image: '/cables.webp' },
  { id: 'audifonos', name: 'Audífonos', brand: 'cubitt', categories: ['Audífonos', 'Audio'], image: '/CT-PWANC4V.webp' },
  { id: 'bocinas', name: 'Bocinas', brand: 'cubitt', categories: ['Bocinas', 'Audio'], image: '/CT-PWPRO2-2.webp' },
];

function categoryPath(catalog, card) {
  const brand = catalog.status === 'ready' ? catalog.data.brands[card.brand] : null;
  if (!brand) return catalogPath(card.brand);
  const targets = card.categories.map((name) => normalizeText(name));
  const match =
    brand.categories.find((category) => targets.includes(normalizeText(category.name))) ||
    brand.categories.find((category) =>
      targets.some((target) => normalizeText(category.name).includes(target) || normalizeText(category.slug).includes(target)),
    );
  return catalogPath(card.brand, match?.slug);
}

export default function CategoriesSection() {
  const catalog = useCatalog();
  const trackRef = useRef(null);
  const snapTimer = useRef(0);
  const [isMobile, setIsMobile] = useState(false);
  const [edges, setEdges] = useState({ atStart: true, atEnd: false });

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    const sync = () => setIsMobile(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || !isMobile) {
      setEdges({ atStart: true, atEnd: true });
      return;
    }

    const measure = () => {
      const max = track.scrollWidth - track.clientWidth;
      setEdges({
        atStart: track.scrollLeft <= 2,
        atEnd: max <= 2 || track.scrollLeft >= max - 2,
      });
    };

    measure();
    track.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    const observer = new ResizeObserver(measure);
    observer.observe(track);

    return () => {
      window.clearTimeout(snapTimer.current);
      track.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      observer.disconnect();
    };
  }, [isMobile]);

  const scrollByColumn = (direction) => {
    if (!isMobile) return;
    const track = trackRef.current;
    if (!track) return;
    const cards = [...track.querySelectorAll('.discover-card')];
    if (cards.length === 0) return;

    const trackRect = track.getBoundingClientRect();
    const padding = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    const columns = [];
    cards.forEach((card) => {
      const left = card.getBoundingClientRect().left - trackRect.left + track.scrollLeft;
      if (!columns.some((value) => Math.abs(value - left) < 2)) columns.push(left);
    });
    columns.sort((a, b) => a - b);

    const origin = track.scrollLeft + padding;
    let index = 0;
    let best = Infinity;
    columns.forEach((left, i) => {
      const dist = Math.abs(left - origin);
      if (dist < best) {
        best = dist;
        index = i;
      }
    });

    const next = Math.min(columns.length - 1, Math.max(0, index + direction));
    const max = track.scrollWidth - track.clientWidth;
    const target = Math.min(max, Math.max(0, columns[next] - padding));
    if (Math.abs(target - track.scrollLeft) < 1) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.style.scrollSnapType = 'none';
    track.scrollTo({ left: target, behavior: reduced ? 'auto' : 'smooth' });

    const restoreSnap = () => {
      track.style.scrollSnapType = '';
      track.removeEventListener('scrollend', restoreSnap);
    };
    track.addEventListener('scrollend', restoreSnap);
    window.clearTimeout(snapTimer.current);
    snapTimer.current = window.setTimeout(restoreSnap, reduced ? 0 : 700);
  };

  return (
    <section className="discover-section" aria-labelledby="discover-title">
      <h2 id="discover-title" className="discover-title">
        Descubre por categoría de producto
      </h2>

      <div className="discover-carousel">
        <div
          className="discover-track"
          ref={trackRef}
          aria-label="Categorías de producto"
          {...(isMobile
            ? {
                role: 'region',
                'aria-roledescription': 'carrusel',
                tabIndex: 0,
                onKeyDown: (event) => {
                  if (event.key === 'ArrowRight') {
                    event.preventDefault();
                    scrollByColumn(1);
                  } else if (event.key === 'ArrowLeft') {
                    event.preventDefault();
                    scrollByColumn(-1);
                  }
                },
              }
            : { role: 'list' })}
        >
          {CATEGORIES.map((card) => (
            <Link key={card.id} to={categoryPath(catalog, card)} className={`discover-card${card.compact ? ' discover-card--compact' : ''}`}>
              <span className="discover-card__media">
                <img src={card.image} alt="" loading="lazy" decoding="async" />
              </span>
              <span className="discover-card__name">{card.name}</span>
            </Link>
          ))}
        </div>

        {isMobile && (
          <>
            <button
              type="button"
              className="discover-nav discover-nav--prev"
              aria-label="Ver categorías anteriores"
              hidden={edges.atStart}
              onClick={() => scrollByColumn(-1)}
            >
              <ChevronLeft size={22} strokeWidth={2.25} />
            </button>
            <button
              type="button"
              className="discover-nav discover-nav--next"
              aria-label="Ver más categorías"
              hidden={edges.atEnd}
              onClick={() => scrollByColumn(1)}
            >
              <ChevronRight size={22} strokeWidth={2.25} />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
