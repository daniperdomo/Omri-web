import React from 'react';
import SnapCarousel from './SnapCarousel';
import { normalizeText, useCatalog } from '../lib/catalog';
import { Link, catalogPath } from '../lib/router';

function findCategoryPath(catalog, brandSlug, keyword) {
  const brand = catalog.status === 'ready' ? catalog.data.brands[brandSlug] : null;
  const wanted = normalizeText(keyword);
  const match = brand?.categories.find(
    (category) =>
      normalizeText(category.name).includes(wanted) ||
      normalizeText(category.slug).includes(wanted),
  );
  return catalogPath(brandSlug, match?.slug);
}

export default function ShowcaseSection() {
  const catalog = useCatalog();
  const omriChargerTo = findCategoryPath(catalog, 'omri', 'cargador');
  const gshockTo = findCategoryPath(catalog, 'casio', 'g-shock');
  const cubittWatchTo = findCategoryPath(catalog, 'cubitt', 'smartwatch');

  return (
    <section className="showcase-section">

      <div className="showcase-container">
        <SnapCarousel trackClassName="showcase-grid" label="Marcas destacadas">
          {/* Card 1: OMRI Brand - Cargador de pared OMRI */}
          <div className="showcase-card showcase-card-large">
            <div className="showcase-img-box">
              <img
                src="/omripower.webp"
                alt="Cargador de pared rápido Omri Power"
                className="showcase-img"
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="showcase-info">
              <h2 className="showcase-title">Carga rápida. Omri Power.</h2>
              <p className="showcase-desc">
                Cargador de pared compacto y eficiente para llevar tus dispositivos al máximo de energía todos los días.
              </p>
              <Link to={omriChargerTo} className="showcase-link">
                <span>DESCUBRIR OMRI CHARGER</span>
                <span className="omri-bar"></span>
              </Link>
            </div>
          </div>

          {/* Card 2: CASIO Brand - G-SHOCK */}
          <div className="showcase-card showcase-card-middle">
            <div className="showcase-img-box showcase-img-box-square">
              <img
                src="/GA-010-1A_wrist.webp"
                alt="Casio G-SHOCK GA-010 en la muñeca"
                className="showcase-img"
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="showcase-info">
              <h3 className="showcase-title">
                Resistencia legendaria.<br />Casio G-SHOCK.
              </h3>
              <p className="showcase-desc">
                Estructura de carbono de alta durabilidad con el icónico diseño octogonal y precisión inigualable.
              </p>
              <Link to={gshockTo} className="showcase-link">
                <span>EXPLORAR CASIO G-SHOCK</span>
                <span className="omri-bar"></span>
              </Link>
            </div>
          </div>

          {/* Card 3: CUBITT Brand - Reloj Viva Pro 2 */}
          <div className="showcase-card showcase-card-right">
            <div className="showcase-img-box showcase-img-box-pop">
              <img
                src="/vivap2.webp"
                alt="Smartwatch Cubitt Viva Pro 2"
                className="showcase-img"
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="showcase-info">
              <h3 className="showcase-title">Tu vida en movimiento. Viva Pro 2.</h3>
              <p className="showcase-desc">
                Monitoreo de salud continuo, pantalla AMOLED ultra brillante y más de 60 modos deportivos para tu día a día.
              </p>
              <Link to={cubittWatchTo} className="showcase-link">
                <span>CONOCER VIVA PRO 2</span>
                <span className="omri-bar"></span>
              </Link>
            </div>
          </div>
        </SnapCarousel>
      </div>
    </section>
  );
}
