import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { ChevronDown, ChevronUp, ArrowRight, SlidersHorizontal, X } from 'lucide-react';
import ProductCard from './ProductCard';
import { useCatalog } from '../lib/catalog';
import { Link, catalogPath, navigate } from '../lib/router';
import { applyMeta, catalogMeta } from '../lib/seo';

// Reusable accordion filter section for the drawer
function FilterSection({ title, isOpen, onToggle, children }) {
  return (
    <div className="filter-section">
      <button
        type="button"
        className="filter-section-header"
        onClick={onToggle}
        aria-expanded={isOpen}
      >
        <span className="filter-section-title">{title}</span>
        {isOpen ? <ChevronUp size={16} strokeWidth={2} /> : <ChevronDown size={16} strokeWidth={2} />}
      </button>
      {isOpen && (
        <div className="filter-section-body">
          {children}
        </div>
      )}
      <div className="filter-divider" />
    </div>
  );
}

const priceRanges = [
  { id: 'all', label: 'Todos los precios' },
  { id: 'under-100', label: 'Menos de $100', min: 0, max: 100 },
  { id: '100-200', label: '$100 – $200', min: 100, max: 200 },
  { id: 'over-200', label: 'Más de $200', min: 200, max: 9999 },
];

// Cubitt shows one card per color. The other brands stay one card per product.
function catalogCards(products, brandKey) {
  if (brandKey !== 'cubitt') {
    return products.map((product) => ({ key: product.id, product, color: null }));
  }
  return products.flatMap((product) => {
    const colors = product.colors ?? [];
    if (colors.length === 0) return [{ key: product.id, product, color: null }];
    return colors.map((color) => ({ key: `${product.id}-${color.id}`, product, color }));
  });
}

export function CatalogStatus({ title, description, action }) {
  return (
    <main className="catalog-page-wrapper">
      <section className="catalog-content-section">
        <div className="catalog-container">
          <div className="catalog-empty-state">
            <h3 className="empty-title">{title}</h3>
            {description && <p className="empty-desc">{description}</p>}
            {action}
          </div>
        </div>
      </section>
    </main>
  );
}

export default function CatalogPage(props) {
  const catalog = useCatalog();
  const brandKey = (props.brandSlug || 'casio').toLowerCase();

  if (catalog.status === 'loading') return <CatalogStatus title="Cargando catálogo…" />;
  if (catalog.status === 'error') {
    return (
      <CatalogStatus
        title="No pudimos cargar el catálogo"
        description="Revisa tu conexión e inténtalo de nuevo en unos minutos."
      />
    );
  }

  const brandData = catalog.data.brands[brandKey];
  if (!brandData) {
    return (
      <CatalogStatus
        title="No encontramos esta página"
        description="Puede que el enlace esté mal escrito o que la marca ya no esté disponible."
        action={
          <Link to="/" className="empty-reset-btn">
            Ir al inicio
          </Link>
        }
      />
    );
  }

  return <CatalogView brandKey={brandKey} brandData={brandData} categorySlug={props.categorySlug} />;
}

function CatalogView({ brandKey, brandData, categorySlug }) {

  // Drawer modal state
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

  // The category lives in the URL (/casio/g-shock) so it can be shared
  const currentCategory = categorySlug
    ? brandData.categories.find((c) => c.slug.toLowerCase() === categorySlug) || null
    : null;
  const selectedCategory = currentCategory?.name ?? null;
  const setSelectedCategory = useCallback(
    (name) => {
      const category = brandData.categories.find((c) => c.name === name);
      navigate(catalogPath(brandKey, category?.slug), { replace: true });
    },
    [brandData, brandKey],
  );

  useEffect(() => {
    if (categorySlug && !currentCategory) navigate(catalogPath(brandKey), { replace: true });
  }, [brandKey, categorySlug, currentCategory]);

  const [onlyInStock, setOnlyInStock] = useState(false);
  const [selectedPriceRange, setSelectedPriceRange] = useState('all');
  const [sortBy, setSortBy] = useState('featured');

  // Drawer Accordion open states
  const [sortOpen, setSortOpen] = useState(true); // Open by default matching reference
  const [availOpen, setAvailOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(!categorySlug);
  const [priceOpen, setPriceOpen] = useState(false);

  // Lock body scroll and handle Escape key when drawer is open
  useEffect(() => {
    if (isFilterDrawerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsFilterDrawerOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFilterDrawerOpen]);

  // Filtering and Sorting logic
  const filteredProducts = useMemo(() => {
    if (!currentCategory) return [];

    let list = brandData.products.filter((product) => product.categorySlug === currentCategory.slug);
    if (onlyInStock) {
      list = list.filter(p => p.inStock);
    }
    if (selectedPriceRange !== 'all') {
      const range = priceRanges.find(r => r.id === selectedPriceRange);
      if (range) list = list.filter(p => p.price >= range.min && p.price <= range.max);
    }
    if (sortBy === 'price-asc') list.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') list.sort((a, b) => b.price - a.price);
    else if (sortBy === 'name-asc') list.sort((a, b) => a.title.localeCompare(b.title));

    return list;
  }, [brandData, currentCategory, onlyInStock, selectedPriceRange, sortBy]);

  const resetFilters = () => {
    setSelectedCategory('Todos');
    setOnlyInStock(false);
    setSelectedPriceRange('all');
    setSortBy('featured');
  };

  // Active filters count
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedCategory) count++;
    if (onlyInStock) count++;
    if (selectedPriceRange !== 'all') count++;
    if (sortBy !== 'featured') count++;
    return count;
  }, [selectedCategory, onlyInStock, selectedPriceRange, sortBy]);

  const hasActiveFilters = activeFiltersCount > 0;

  // Removable applied filter chips
  const appliedFilters = useMemo(() => {
    const chips = [];
    if (selectedCategory) {
      chips.push({
        id: 'category',
        label: selectedCategory,
        onRemove: () => setSelectedCategory('Todos'),
      });
    }
    if (onlyInStock) {
      chips.push({
        id: 'stock',
        label: 'En existencia',
        onRemove: () => setOnlyInStock(false),
      });
    }
    if (selectedPriceRange !== 'all') {
      const range = priceRanges.find(r => r.id === selectedPriceRange);
      chips.push({
        id: 'price',
        label: range ? range.label : selectedPriceRange,
        onRemove: () => setSelectedPriceRange('all'),
      });
    }
    if (sortBy !== 'featured') {
      const sortLabels = {
        'price-asc': 'Precio (menor)',
        'price-desc': 'Precio (mayor)',
        'name-asc': 'Nombre (A-Z)'
      };
      chips.push({
        id: 'sort',
        label: sortLabels[sortBy] || sortBy,
        onRemove: () => setSortBy('featured'),
      });
    }
    return chips;
  }, [selectedCategory, onlyInStock, selectedPriceRange, sortBy, setSelectedCategory]);

  // Stock counts
  const categoryProducts = currentCategory
    ? brandData.products.filter((product) => product.categorySlug === currentCategory.slug)
    : brandData.products;
  const inStockCount = categoryProducts.filter(p => p.inStock).length;
  const outOfStockCount = categoryProducts.filter(p => !p.inStock).length;

  // Helper for capitalizing the first letter of each word
  const toTitleCase = (str) => {
    if (!str) return '';
    return str
      .split(' ')
      .map(word => word ? word.charAt(0).toUpperCase() + word.slice(1) : '')
      .join(' ');
  };

  // Editorial Title & Description matching requested layout
  const headerTitle = useMemo(() => {
    if (selectedCategory) {
      return `${brandData.name} · ${toTitleCase(selectedCategory)}`;
    }
    if (brandKey === 'cubitt') return 'Smartwatches y Wearables Cubitt';
    if (brandKey === 'omri') return 'Colección Exclusiva Omri';
    return `Relojes ${brandData.name}`;
  }, [brandData, brandKey, selectedCategory]);

  const headerDescription = useMemo(() => {
    if (brandData.description) return brandData.description;
    if (brandKey === 'casio') {
      return 'Explora la legendaria gama de relojes Casio. Desde la máxima resistencia Carbon Core Guard y protección extrema de G-SHOCK, hasta la sofisticación de Edifice y la elegancia retro de la línea Vintage. Precisión de ingeniería japonesa concebida para superar cualquier desafío.';
    }
    if (brandKey === 'cubitt') {
      return 'Descubre la última tecnología en smartwatches Cubitt con pantallas AMOLED de alta definición, GPS integrado y sensores avanzados de salud. Diseñados para potenciar tus entrenamientos y acompañar tu ritmo diario.';
    }
    if (brandKey === 'omri') {
      return 'Diseño vanguardista, ingeniería meticulosa y acabados premium. Cada pieza de la línea Omri combina innovación funcional con una estética refinada concebida para destacar con sobriedad y distinción.';
    }
    return brandData.tagline;
  }, [brandKey, brandData]);

  const metaImage = (currentCategory
    ? brandData.products.find((p) => p.categorySlug === currentCategory.slug)
    : brandData.products[0])?.image;

  useEffect(() => {
    applyMeta(
      catalogMeta({
        brandName: brandData.name,
        categoryName: currentCategory?.name,
        description: headerDescription,
        image: metaImage,
      }),
    );
  }, [brandData.name, currentCategory, headerDescription, metaImage]);

  return (
    <main className="catalog-page-wrapper">

      {/* Editorial Header (Omri Version with Back, Breadcrumbs, Uppercase Title, Superscript Count & Description) */}
      <section className="catalog-editorial-header">
        <div className="catalog-container">
          {/* Top navigation row: Breadcrumbs */}
          <div className="catalog-editorial-nav">
            <nav className="catalog-breadcrumbs" aria-label="Miga de pan">
              <Link to="/" className="catalog-crumb-link">
                Inicio
              </Link>
              <span className="catalog-crumb-divider">/</span>
              <Link
                to={catalogPath(brandKey)}
                className={`catalog-crumb-link ${selectedCategory ? '' : 'is-current'}`}
              >
                {brandData.name}
              </Link>
              {selectedCategory && (
                <>
                  <span className="catalog-crumb-divider">/</span>
                  <span className="catalog-crumb-current">{selectedCategory}</span>
                </>
              )}
            </nav>
          </div>

          {/* Bold Uppercase Heading */}
          <div className="catalog-editorial-title-box">
            <h1 className="catalog-editorial-title">
              {headerTitle}
            </h1>
          </div>

          {/* Editorial Description Text */}
          <p className="catalog-editorial-description">
            {headerDescription}
          </p>
        </div>
      </section>

      {/* Main Catalog Content: Top Toolbar & Full-Width 4-Column Grid */}
      <section className="catalog-content-section">
        <div className="catalog-container">

          {/* Toolbar: Filter & Sort button on top-right */}
          <div className="catalog-toolbar">
            <button
              type="button"
              className="filter-sort-trigger-btn"
              onClick={() => setIsFilterDrawerOpen(true)}
              aria-label="Abrir panel de filtros y orden"
            >
              <span className="filter-sort-text">Filtrar y ordenar</span>
              <SlidersHorizontal size={15} strokeWidth={2.2} className="filter-sort-icon" />
              {activeFiltersCount > 0 && (
                <span className="filter-sort-badge">{activeFiltersCount}</span>
              )}
            </button>
          </div>

          {/* Full-Width 4-Column Products Grid */}
          {filteredProducts.length > 0 ? (
            <div className="catalog-grid">
              {catalogCards(filteredProducts, brandKey).map((card) => (
                <ProductCard key={card.key} product={card.product} color={card.color} />
              ))}
            </div>
          ) : !currentCategory ? (
            <div className="catalog-empty-state">
              <div className="empty-icon-circle">
                <SlidersHorizontal size={28} />
              </div>
              <h3 className="empty-title">Elige una categoría</h3>
              <p className="empty-desc">
                Los productos de {brandData.name} se ven por categoría, desde el menú o desde el filtro.
              </p>
              <button type="button" className="empty-reset-btn" onClick={() => { setCategoryOpen(true); setIsFilterDrawerOpen(true); }}>
                Abrir filtro
              </button>
            </div>
          ) : (
            <div className="catalog-empty-state">
              <div className="empty-icon-circle">
                <SlidersHorizontal size={28} />
              </div>
              <h3 className="empty-title">No hay productos disponibles</h3>
              <p className="empty-desc">
                No encontramos productos con los filtros seleccionados para {brandData.name}.
              </p>
              <button className="empty-reset-btn" onClick={resetFilters}>
                Restablecer filtros
              </button>
            </div>
          )}

        </div>
      </section>

      {/* =========================================================================
          FILTER & SORT SLIDE-OVER DRAWER (ADIDAS / OMRI PREMIUM STYLE)
          ========================================================================= */}
      <div
        className={`catalog-drawer-overlay ${isFilterDrawerOpen ? 'is-open' : ''}`}
        onClick={() => setIsFilterDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={`catalog-drawer-panel ${isFilterDrawerOpen ? 'is-open' : ''}`}
        aria-label="Panel de filtros y orden"
        role="dialog"
        aria-modal="true"
      >
        {/* Drawer Header */}
        <div className="catalog-drawer-header">
          <h2 className="catalog-drawer-title">FILTRAR Y ORDENAR</h2>
          <div className="catalog-drawer-header-actions">
            {hasActiveFilters && (
              <button
                type="button"
                className="catalog-drawer-clear-btn"
                onClick={resetFilters}
              >
                Limpiar todo
              </button>
            )}
            <button
              type="button"
              className="catalog-drawer-close-btn"
              onClick={() => setIsFilterDrawerOpen(false)}
              aria-label="Cerrar panel de filtros"
            >
              <X size={20} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Drawer Scrollable Content */}
        <div className="catalog-drawer-body">

          {/* Applied filters section */}
          {appliedFilters.length > 0 && (
            <div className="drawer-applied-section">
              <h3 className="drawer-section-heading">Filtros aplicados</h3>
              <div className="drawer-applied-chips">
                {appliedFilters.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    className="drawer-filter-chip"
                    onClick={chip.onRemove}
                    title={`Remover filtro ${chip.label}`}
                  >
                    <X size={12} strokeWidth={2.5} />
                    <span>{chip.label}</span>
                  </button>
                ))}
              </div>
              <div className="filter-divider" />
            </div>
          )}

          {/* Section: Sort by (Open by default) */}
          <FilterSection title="Ordenar por" isOpen={sortOpen} onToggle={() => setSortOpen(!sortOpen)}>
            <label className="filter-checkbox-label">
              <input
                type="radio"
                name="drawer-sort"
                className="filter-checkbox-input"
                checked={sortBy === 'featured'}
                onChange={() => setSortBy('featured')}
              />
              <span className="filter-custom-checkbox filter-custom-radio" />
              <span className="filter-checkbox-text">Destacados</span>
            </label>
            <label className="filter-checkbox-label">
              <input
                type="radio"
                name="drawer-sort"
                className="filter-checkbox-input"
                checked={sortBy === 'price-asc'}
                onChange={() => setSortBy('price-asc')}
              />
              <span className="filter-custom-checkbox filter-custom-radio" />
              <span className="filter-checkbox-text">Menor precio</span>
            </label>
            <label className="filter-checkbox-label">
              <input
                type="radio"
                name="drawer-sort"
                className="filter-checkbox-input"
                checked={sortBy === 'price-desc'}
                onChange={() => setSortBy('price-desc')}
              />
              <span className="filter-custom-checkbox filter-custom-radio" />
              <span className="filter-checkbox-text">Mayor precio</span>
            </label>
            <label className="filter-checkbox-label">
              <input
                type="radio"
                name="drawer-sort"
                className="filter-checkbox-input"
                checked={sortBy === 'name-asc'}
                onChange={() => setSortBy('name-asc')}
              />
              <span className="filter-custom-checkbox filter-custom-radio" />
              <span className="filter-checkbox-text">Nombre (A - Z)</span>
            </label>
          </FilterSection>

          {/* Section: Disponibilidad */}
          <FilterSection title="Disponibilidad" isOpen={availOpen} onToggle={() => setAvailOpen(!availOpen)}>
            <label className="filter-checkbox-label">
              <input
                type="checkbox"
                className="filter-checkbox-input"
                checked={onlyInStock}
                onChange={() => setOnlyInStock(!onlyInStock)}
              />
              <span className="filter-custom-checkbox" />
              <span className="filter-checkbox-text">En existencia ({inStockCount})</span>
            </label>
            <label className="filter-checkbox-label filter-checkbox-muted">
              <input
                type="checkbox"
                className="filter-checkbox-input"
                checked={false}
                readOnly
                disabled
              />
              <span className="filter-custom-checkbox" />
              <span className="filter-checkbox-text">Agotado ({outOfStockCount})</span>
            </label>
          </FilterSection>

          {/* Section: Categoría */}
          <FilterSection title="Categoría / Tipo de producto" isOpen={categoryOpen} onToggle={() => setCategoryOpen(!categoryOpen)}>
            {brandData.categories.map((category) => {
              const cat = category.name;
              const count = brandData.products.filter(p => p.categorySlug === category.slug).length;
              return (
                <label key={cat} className="filter-checkbox-label">
                  <input
                    type="radio"
                    name="drawer-category"
                    className="filter-checkbox-input"
                    checked={selectedCategory === cat}
                    onChange={() => setSelectedCategory(cat)}
                  />
                  <span className="filter-custom-checkbox filter-custom-radio" />
                  <span className="filter-checkbox-text">{cat} ({count})</span>
                </label>
              );
            })}
          </FilterSection>

          {/* Section: Precio */}
          <FilterSection title="Rango de precio" isOpen={priceOpen} onToggle={() => setPriceOpen(!priceOpen)}>
            {priceRanges.map((range) => (
              <label key={range.id} className="filter-checkbox-label">
                <input
                  type="radio"
                  name="drawer-price"
                  className="filter-checkbox-input"
                  checked={selectedPriceRange === range.id}
                  onChange={() => setSelectedPriceRange(range.id)}
                />
                <span className="filter-custom-checkbox filter-custom-radio" />
                <span className="filter-checkbox-text">{range.label}</span>
              </label>
            ))}
          </FilterSection>

        </div>

        {/* Drawer Sticky Footer CTA */}
        <div className="catalog-drawer-footer">
          <button
            type="button"
            className="drawer-footer-submit-btn"
            onClick={() => setIsFilterDrawerOpen(false)}
          >
            <span>Ver productos</span>
            <ArrowRight size={18} strokeWidth={2.4} />
          </button>
        </div>

      </aside>

    </main>
  );
}
