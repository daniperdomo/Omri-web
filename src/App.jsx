import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import ShowcaseSection from './components/ShowcaseSection';
import LatestDropsSection from './components/LatestDropsSection';
import CategoriesSection from './components/CategoriesSection';
import CatalogPage from './components/CatalogPage';
import ProductDetailPage from './components/ProductDetailPage';
import Footer from './components/Footer';

export default function App() {
  const [currentView, setCurrentView] = useState('home'); // 'home' | 'catalog' | 'product-detail'
  const [selectedBrand, setSelectedBrand] = useState('casio');
  const [selectedSubcategory, setSelectedSubcategory] = useState('Todos');
  const [selectedProduct, setSelectedProduct] = useState(null);

  // Sync with URL hash if loaded with #casio, #cubitt, #omri
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.toLowerCase().replace('#', '');
      if (['casio', 'cubitt', 'omri'].includes(hash)) {
        setSelectedBrand(hash);
        setSelectedSubcategory('Todos');
        setCurrentView('catalog');
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else if (hash === 'home' || hash === '') {
        setCurrentView('home');
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    };

    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const handleSelectBrand = (brandSlug, subcategory = 'Todos') => {
    setSelectedBrand(brandSlug.toLowerCase());
    setSelectedSubcategory(subcategory);
    setCurrentView('catalog');
    setSelectedProduct(null);
    window.location.hash = brandSlug.toLowerCase();
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleNavigateHome = () => {
    setCurrentView('home');
    setSelectedProduct(null);
    window.location.hash = 'home';
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSelectProduct = (product) => {
    setSelectedProduct(product);
    setCurrentView('product-detail');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleBackToCatalog = () => {
    setCurrentView('catalog');
    setSelectedProduct(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <div className="app-container">
      {/* Sticky Header Navbar */}
      <Navbar 
        cartCount={2} 
        currentView={currentView}
        activeBrand={selectedBrand}
        onSelectBrand={handleSelectBrand}
        onNavigateHome={handleNavigateHome}
      />

      {currentView === 'product-detail' && selectedProduct ? (
        /* Product Detail View (Giant Unified Container Page) */
        <ProductDetailPage
          product={selectedProduct}
          onBack={handleBackToCatalog}
        />
      ) : currentView === 'catalog' ? (
        /* Brand Catalog View (Casio, Cubitt, Omri) */
        <CatalogPage
          key={selectedBrand}
          brandSlug={selectedBrand}
          initialCategory={selectedSubcategory}
          onNavigateHome={handleNavigateHome}
          onSelectProduct={handleSelectProduct}
        />
      ) : (
        /* Home View: Hero + showcase, drops, and categories */
        <>
          {/* Primary Hero Section */}
          <Hero />

          {/* Sections 2 & 3: Unified Experience (Brand Showcase + Latest Drops) */}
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

            {/* Section 2: Feature Showcase Grid (Brands) */}
            <ShowcaseSection />

            {/* Section 3: Latest Drops Section (4-Column Grid) */}
            <LatestDropsSection />
          </div>

          {/* Section 4: Discover by product category */}
          <CategoriesSection onSelectBrand={handleSelectBrand} />
        </>
      )}

      {/* Footer Section */}
      <Footer />
    </div>
  );
}
