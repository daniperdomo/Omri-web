import React, { useEffect, useMemo } from 'react';
import { useCatalog } from '../lib/catalog';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, whatsappUrl } from '../lib/contact';
import { Link, catalogPath } from '../lib/router';
import { applyMeta, sitemapMeta } from '../lib/seo';

function SitemapGroup({ label, items }) {
  return (
    <div className="sitemap-group">
      <h2 className="sitemap-label">{label}</h2>
      <ul className="sitemap-links">
        {items.map((item) => (
          <li key={item.to + item.label}>
            {item.external ? (
              <a href={item.to} target="_blank" rel="noopener noreferrer">{item.label}</a>
            ) : item.hash ? (
              <a href={item.to}>{item.label}</a>
            ) : (
              <Link to={item.to}>{item.label}</Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function SitemapPage() {
  const catalog = useCatalog();
  const whatsappHref = whatsappUrl();

  useEffect(() => applyMeta(sitemapMeta()), []);

  const { brands, categories } = useMemo(() => {
    if (catalog.status !== 'ready') return { brands: [], categories: [] };
    const brandList = Object.values(catalog.data.brands);
    return {
      brands: brandList.map((brand) => ({ label: brand.name, to: catalogPath(brand.slug) })),
      categories: brandList.flatMap((brand) =>
        brand.categories.map((category) => ({
          label: category.name,
          to: catalogPath(brand.slug, category.slug),
        })),
      ),
    };
  }, [catalog]);

  const catalogNote =
    catalog.status === 'loading'
      ? 'Cargando catálogo…'
      : catalog.status === 'error'
        ? 'No pudimos cargar el catálogo.'
        : null;

  return (
    <main className="sitemap-page">
      <div className="sitemap-container">
        <section className="sitemap-section" aria-labelledby="sitemap-productos">
          <h1 id="sitemap-productos" className="sitemap-title">Productos</h1>

          {brands.length > 0 && <SitemapGroup label="Marcas" items={brands} />}

          {catalogNote ? (
            <p className="sitemap-note">{catalogNote}</p>
          ) : (
            <>
              {categories.length > 0 && <SitemapGroup label="Categoría" items={categories} />}
            </>
          )}
        </section>

        <section className="sitemap-section" aria-labelledby="sitemap-descubre">
          <h1 id="sitemap-descubre" className="sitemap-title">Descubre</h1>
          <SitemapGroup
            label="Omri"
            items={[
              { label: 'Inicio', to: '/' },
              { label: 'Nuestra historia', to: '#historia', hash: true },
              { label: 'Empleo', to: '#empleo', hash: true },
            ]}
          />
          <SitemapGroup
            label="Asistencia"
            items={[
              { label: 'Garantía & Devoluciones', to: '#garantia', hash: true },
              { label: 'WhatsApp', to: whatsappHref, external: true },
              { label: `Instagram (${INSTAGRAM_HANDLE})`, to: INSTAGRAM_URL, external: true },
              { label: 'Términos de uso', to: '#terminos', hash: true },
              { label: 'Política de privacidad', to: '#privacidad', hash: true },
            ]}
          />
        </section>
      </div>
    </main>
  );
}
