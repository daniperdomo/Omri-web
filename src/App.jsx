import React, { Suspense, lazy, useEffect } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import ShowcaseSection from './components/ShowcaseSection';
import LatestDropsSection from './components/LatestDropsSection';
import CategoriesSection from './components/CategoriesSection';
import { CatalogStatus } from './components/CatalogStatus';
import ErrorBoundary from './components/ErrorBoundary';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';

const CatalogPage = lazy(() => import('./components/CatalogPage'));
const ProductDetailPage = lazy(() => import('./components/ProductDetailPage'));
const SitemapPage = lazy(() => import('./components/SitemapPage'));
const CheckoutPage = lazy(() => import('./components/CheckoutPage'));
import { findProductBySlug, useCatalog } from './lib/catalog';
import { Link, navigate, parseRoute, usePathname } from './lib/router';
import { applyMeta, homeMeta } from './lib/seo';

// Enlaces antiguos con hash (#casio) siguen funcionando.
function redirectLegacyHash() {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (window.location.pathname !== '/' || !hash) return;
  if (hash === 'home') navigate('/', { replace: true });
  else if (hash === 'mapa') navigate('/mapa-del-sitio', { replace: true });
  else if (['casio', 'cubitt', 'omri'].includes(hash)) navigate(`/${hash}`, { replace: true });
}

export default function App() {
  const pathname = usePathname();
  const route = parseRoute(pathname);
  const catalog = useCatalog();

  useEffect(redirectLegacyHash, []);

  const product =
    route.name === 'product' && catalog.status === 'ready' ? findProductBySlug(catalog.data, route.slug) : null;
  const activeBrand = route.name === 'catalog' ? route.brand : product?.brand ?? null;

  const isCheckout = route.name === 'checkout';

  return (
    <div className="app-container">
      {!isCheckout && <Navbar activeBrand={activeBrand} />}

      <ErrorBoundary resetKey={pathname}>
        {route.name === 'home' && <HomePage />}
        <Suspense fallback={<CatalogStatus title="Cargando…" />}>
          {route.name === 'catalog' && (
            <CatalogPage key={route.brand} brandSlug={route.brand} categorySlug={route.category} />
          )}
          {route.name === 'product' && <ProductRoute catalog={catalog} product={product} />}
          {route.name === 'sitemap' && <SitemapPage />}
          {route.name === 'checkout' && <CheckoutPage />}
        </Suspense>
        {route.name === 'not-found' && <NotFound />}
      </ErrorBoundary>

      {!isCheckout && <Footer />}
      <CartDrawer />
    </div>
  );
}

function ProductRoute({ catalog, product }) {
  if (catalog.status === 'loading') return <CatalogStatus title="Cargando producto…" />;
  if (catalog.status === 'error') {
    return (
      <CatalogStatus
        title="No pudimos cargar el producto"
        description="Revisa tu conexión e inténtalo de nuevo en unos minutos."
      />
    );
  }
  if (!product) return <NotFound title="Este producto ya no está disponible" />;
  return <ProductDetailPage product={product} />;
}

function NotFound({ title = 'No encontramos esta página' }) {
  useEffect(() => applyMeta({ ...homeMeta(), title: `${title} | Omri` }), [title]);
  return (
    <CatalogStatus
      title={title}
      description="Puede que el enlace esté mal escrito o que el producto se haya retirado del catálogo."
      action={
        <Link to="/" className="empty-reset-btn">
          Ir al inicio
        </Link>
      }
    />
  );
}

function HomePage() {
  useEffect(() => applyMeta(homeMeta()), []);

  return (
    <>
      <Hero />

      <div className="unified-showcase-flow">
        <div className="unified-bg-canvas" aria-hidden="true">
          <svg
            viewBox="0 0 1600 1800"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            preserveAspectRatio="xMidYMin slice"
          >
            <circle cx="800" cy="300" r="160" stroke="rgba(232, 220, 181, 0.48)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <circle cx="800" cy="300" r="280" stroke="rgba(232, 220, 181, 0.40)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <circle cx="800" cy="300" r="420" stroke="rgba(232, 220, 181, 0.35)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <circle cx="800" cy="300" r="580" stroke="rgba(232, 220, 181, 0.30)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <circle cx="800" cy="300" r="760" stroke="rgba(232, 220, 181, 0.25)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <circle cx="800" cy="300" r="960" stroke="rgba(232, 220, 181, 0.21)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <circle cx="800" cy="300" r="1180" stroke="rgba(232, 220, 181, 0.17)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <circle cx="800" cy="300" r="1420" stroke="rgba(232, 220, 181, 0.13)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <circle cx="800" cy="300" r="1680" stroke="rgba(232, 220, 181, 0.09)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            <circle cx="800" cy="300" r="1960" stroke="rgba(232, 220, 181, 0.06)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>

        <ShowcaseSection />
        <LatestDropsSection />
      </div>

      <CategoriesSection />
    </>
  );
}
