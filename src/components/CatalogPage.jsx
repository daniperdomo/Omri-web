import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import ProductCard from './ProductCard';
import { CatalogStatus } from './CatalogStatus';
import { availabilityOf, defaultVariant } from '../lib/availability';
import { useCatalog } from '../lib/catalog';
import {
  GENDER_LABELS,
  GENDER_ORDER,
  STRAP_OPTIONS,
  WATER_OPTIONS,
  cleanCategoryName,
  curateFeaturedCards,
  getProductCardMeta,
  sortBrandCategories,
} from '../lib/productMeta';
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
      {isOpen && <div className="filter-section-body">{children}</div>}
      <div className="filter-divider" />
    </div>
  );
}

const PRICE_RANGES = [
  { id: 'all', label: 'Todos los precios' },
  { id: 'under-100', label: 'Menos de $100', min: 0, max: 99.99 },
  { id: '100-200', label: '$100 – $200', min: 100, max: 200 },
  { id: 'over-200', label: 'Más de $200', min: 200.01, max: 99999 },
];

const SORT_OPTIONS = [
  { id: 'featured', label: 'Destacados' },
  { id: 'price-asc', label: 'Menor precio' },
  { id: 'price-desc', label: 'Mayor precio' },
  { id: 'name-asc', label: 'Nombre (A – Z)' },
];

// Cubitt shows one card per color. The other brands stay one card per product.
function catalogCards(products, brandKey) {
  const card = (product, color) => {
    const status = availabilityOf(product, color ?? defaultVariant(product));
    return {
      key: color ? `${product.id}-${color.id}` : product.id,
      product,
      color,
      availabilityKey: status.key,
      inStock: status.key === 'disponible',
      meta: getProductCardMeta(product),
    };
  };
  if (brandKey !== 'cubitt') return products.map((product) => card(product, null));
  return products.flatMap((product) => {
    const colors = product.colors ?? [];
    if (colors.length === 0) return [card(product, null)];
    return colors.map((color) => card(product, color));
  });
}

export { CatalogStatus };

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

  return (
    <CatalogView
      brandKey={brandKey}
      brandData={brandData}
      categorySlug={props.categorySlug}
    />
  );
}

function CatalogView({ brandKey, brandData, categorySlug }) {
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

  const orderedCategories = useMemo(
    () => sortBrandCategories(brandKey, brandData.categories),
    [brandKey, brandData.categories],
  );

  // The category lives in the URL (/casio/relojes-g-shock) so it can be shared
  const currentCategory = categorySlug
    ? orderedCategories.find((c) => c.slug.toLowerCase() === categorySlug) || null
    : null;
  const selectedCategory = currentCategory?.name ?? null;
  const selectedCategoryClean = currentCategory
    ? cleanCategoryName(currentCategory.name, currentCategory.slug)
    : null;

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

  // Filter & Sort states
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [selectedGender, setSelectedGender] = useState('all');
  const [selectedStrap, setSelectedStrap] = useState('all');
  const [selectedWater, setSelectedWater] = useState('all');
  const [selectedPriceRange, setSelectedPriceRange] = useState('all');
  const [sortBy, setSortBy] = useState('featured');

  // Drawer Accordion open states
  const [sortOpen, setSortOpen] = useState(true);
  const [availOpen, setAvailOpen] = useState(true);
  const [categoryOpen, setCategoryOpen] = useState(!categorySlug);
  const [genderOpen, setGenderOpen] = useState(true);
  const [strapOpen, setStrapOpen] = useState(false);
  const [waterOpen, setWaterOpen] = useState(false);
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

  // Base cards for the current brand and category
  const allBrandCards = useMemo(
    () => catalogCards(brandData.products, brandKey),
    [brandData.products, brandKey],
  );

  const categoryCards = useMemo(
    () =>
      currentCategory
        ? allBrandCards.filter((c) => c.product.categorySlug === currentCategory.slug)
        : allBrandCards,
    [allBrandCards, currentCategory],
  );

  // Counts per category (for horizontal tabs & drawer)
  const categoryCounts = useMemo(() => {
    const map = new Map();
    for (const card of allBrandCards) {
      const slug = card.product.categorySlug;
      map.set(slug, (map.get(slug) || 0) + 1);
    }
    return map;
  }, [allBrandCards]);

  // Available facet options derived directly from real data
  const genderFacet = useMemo(() => {
    const counts = new Map();
    for (const card of categoryCards) {
      if (card.product.gender) {
        counts.set(card.product.gender, (counts.get(card.product.gender) || 0) + 1);
      }
    }
    const items = GENDER_ORDER.filter((g) => counts.get(g) > 0).map((g) => ({
      id: g,
      label: GENDER_LABELS[g] || g,
      count: counts.get(g),
    }));
    return items.length > 1 ? items : [];
  }, [categoryCards]);

  const strapFacet = useMemo(() => {
    const counts = new Map();
    for (const card of categoryCards) {
      const id = card.meta.strap?.id;
      if (id) counts.set(id, (counts.get(id) || 0) + 1);
    }
    return STRAP_OPTIONS.filter((opt) => counts.get(opt.id) > 0).map((opt) => ({
      ...opt,
      count: counts.get(opt.id),
    }));
  }, [categoryCards]);

  const waterFacet = useMemo(() => {
    if (brandKey !== 'casio') return [];
    const counts = new Map();
    for (const card of categoryCards) {
      const id = card.meta.water?.id;
      if (id) counts.set(id, (counts.get(id) || 0) + 1);
    }
    return WATER_OPTIONS.filter((opt) => counts.get(opt.id) > 0).map((opt) => ({
      ...opt,
      count: counts.get(opt.id),
    }));
  }, [brandKey, categoryCards]);

  const priceFacetCounts = useMemo(() => {
    const map = new Map();
    for (const range of PRICE_RANGES) {
      if (range.id === 'all') {
        map.set(range.id, categoryCards.length);
      } else {
        map.set(
          range.id,
          categoryCards.filter((c) => c.product.price >= range.min && c.product.price <= range.max)
            .length,
        );
      }
    }
    return map;
  }, [categoryCards]);

  const inStockCount = useMemo(
    () => categoryCards.filter((c) => c.inStock).length,
    [categoryCards],
  );
  const outOfStockCount = categoryCards.length - inStockCount;

  // Reset incompatible sub-filters automatically when switching collections
  useEffect(() => {
    if (
      selectedGender !== 'all' &&
      !categoryCards.some((c) => c.product.gender === selectedGender)
    ) {
      setSelectedGender('all');
    }
    if (
      selectedStrap !== 'all' &&
      !categoryCards.some((c) => c.meta.strap?.id === selectedStrap)
    ) {
      setSelectedStrap('all');
    }
    if (
      selectedWater !== 'all' &&
      !categoryCards.some((c) => c.meta.water?.id === selectedWater)
    ) {
      setSelectedWater('all');
    }
  }, [categoryCards, selectedGender, selectedStrap, selectedWater]);

  // Filtering and Sorting logic
  const filteredCards = useMemo(() => {
    let cards = [...categoryCards];

    if (onlyInStock) {
      cards = cards.filter((c) => c.inStock);
    }
    if (selectedGender !== 'all') {
      cards = cards.filter((c) => c.product.gender === selectedGender);
    }
    if (selectedStrap !== 'all') {
      cards = cards.filter((c) => c.meta.strap?.id === selectedStrap);
    }
    if (selectedWater !== 'all') {
      cards = cards.filter((c) => c.meta.water?.id === selectedWater);
    }
    if (selectedPriceRange !== 'all') {
      const range = PRICE_RANGES.find((r) => r.id === selectedPriceRange);
      if (range) {
        cards = cards.filter((c) => c.product.price >= range.min && c.product.price <= range.max);
      }
    }

    if (sortBy === 'price-asc') {
      cards.sort((a, b) => a.product.price - b.product.price);
    } else if (sortBy === 'price-desc') {
      cards.sort((a, b) => b.product.price - a.product.price);
    } else if (sortBy === 'name-asc') {
      cards.sort((a, b) => a.product.title.localeCompare(b.product.title));
    } else {
      cards = curateFeaturedCards(cards, {
        brandKey,
        hasCategoryFilter: Boolean(currentCategory),
      });
    }

    return cards;
  }, [
    categoryCards,
    onlyInStock,
    selectedGender,
    selectedStrap,
    selectedWater,
    selectedPriceRange,
    sortBy,
    brandKey,
    currentCategory,
  ]);

  const resetFilters = () => {
    setSelectedCategory('Todos');
    setOnlyInStock(false);
    setSelectedGender('all');
    setSelectedStrap('all');
    setSelectedWater('all');
    setSelectedPriceRange('all');
    setSortBy('featured');
  };

  // Removable applied filter chips (shown BOTH above the grid AND inside drawer)
  const appliedFilters = useMemo(() => {
    const chips = [];
    if (selectedCategoryClean) {
      chips.push({
        id: 'category',
        label: selectedCategoryClean,
        onRemove: () => setSelectedCategory('Todos'),
      });
    }
    if (onlyInStock) {
      chips.push({
        id: 'stock',
        label: 'Solo disponibles',
        onRemove: () => setOnlyInStock(false),
      });
    }
    if (selectedGender !== 'all') {
      chips.push({
        id: 'gender',
        label: GENDER_LABELS[selectedGender] || selectedGender,
        onRemove: () => setSelectedGender('all'),
      });
    }
    if (selectedStrap !== 'all') {
      const opt = STRAP_OPTIONS.find((s) => s.id === selectedStrap);
      chips.push({
        id: 'strap',
        label: `Correa: ${opt ? opt.label : selectedStrap}`,
        onRemove: () => setSelectedStrap('all'),
      });
    }
    if (selectedWater !== 'all') {
      const opt = WATER_OPTIONS.find((w) => w.id === selectedWater);
      chips.push({
        id: 'water',
        label: `Agua: ${opt ? opt.label : selectedWater}`,
        onRemove: () => setSelectedWater('all'),
      });
    }
    if (selectedPriceRange !== 'all') {
      const range = PRICE_RANGES.find((r) => r.id === selectedPriceRange);
      chips.push({
        id: 'price',
        label: range ? range.label : selectedPriceRange,
        onRemove: () => setSelectedPriceRange('all'),
      });
    }
    return chips;
  }, [
    selectedCategoryClean,
    onlyInStock,
    selectedGender,
    selectedStrap,
    selectedWater,
    selectedPriceRange,
    setSelectedCategory,
  ]);

  const activeFiltersCount = appliedFilters.length;
  const hasActiveFilters = activeFiltersCount > 0;

  // Editorial Title & Description
  const headerTitle = useMemo(() => {
    if (selectedCategoryClean) return `${brandData.name} · ${selectedCategoryClean}`;
    return brandData.name;
  }, [brandData.name, selectedCategoryClean]);

  const headerDescription = useMemo(() => {
    if (brandData.description) return brandData.description;
    if (brandKey === 'casio') {
      return 'Explora la legendaria gama de relojes Casio. Desde la máxima resistencia Carbon Core Guard de G-SHOCK hasta la precisión de EDIFICE y los clásicos digitales de siempre. Ingeniería japonesa original disponible en Venezuela.';
    }
    if (brandKey === 'cubitt') {
      return 'Descubre smartwatches Cubitt con pantallas AMOLED y GPS integrado, junto a su línea de audio, termos térmicos y accesorios diseñados para potenciar tu rutina diaria.';
    }
    if (brandKey === 'omri') {
      return 'Diseño funcional, ingeniería meticulosa y acabados sobrios. Cada pieza de la línea Omri combina utilidad cotidiana con una estética limpia y atemporal.';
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
        categoryName: selectedCategoryClean || currentCategory?.name,
        description: headerDescription,
        image: metaImage,
      }),
    );
  }, [brandData.name, currentCategory, selectedCategoryClean, headerDescription, metaImage]);

  return (
    <main className="catalog-page-wrapper">
      {/* Editorial Header */}
      <section className="catalog-editorial-header">
        <div className="catalog-container">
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
              {selectedCategoryClean && (
                <>
                  <span className="catalog-crumb-divider">/</span>
                  <span className="catalog-crumb-current">{selectedCategoryClean}</span>
                </>
              )}
            </nav>
          </div>

          <div className="catalog-editorial-title-box">
            <h1 className="catalog-editorial-title">{headerTitle}</h1>
          </div>

          <p className="catalog-editorial-description">{headerDescription}</p>
        </div>
      </section>

      {/* Horizontal Collection Pills Bar */}
      {orderedCategories.length > 1 && (
        <section className="catalog-collections-section" aria-label="Colecciones">
          <div className="catalog-container">
            <div className="catalog-collections-track" role="tablist" aria-label="Filtrar por colección">
              <button
                type="button"
                role="tab"
                aria-selected={!selectedCategory}
                className={`catalog-collection-pill ${!selectedCategory ? 'is-active' : ''}`}
                onClick={() => setSelectedCategory('Todos')}
              >
                Todos
              </button>
              {orderedCategories.map((category) => {
                const count = categoryCounts.get(category.slug) || 0;
                if (count === 0) return null;
                const clean = cleanCategoryName(category.name, category.slug);
                const active = selectedCategory === category.name;
                return (
                  <button
                    key={category.slug}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`catalog-collection-pill ${active ? 'is-active' : ''}`}
                    onClick={() => setSelectedCategory(category.name)}
                  >
                    {clean}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Main Catalog Content: Control Bar, Active Chips & Editorial Grid */}
      <section className="catalog-content-section">
        <div className="catalog-container">
          {/* Toolbar */}
          <div className="catalog-toolbar">
            <div className="catalog-toolbar-left">
              <p className="catalog-toolbar-count" aria-live="polite">
                {filteredCards.length === 0
                  ? '0 resultados'
                  : `${filteredCards.length} ${filteredCards.length === 1 ? 'modelo' : 'modelos'}`}
              </p>
            </div>

            <div className="catalog-toolbar-right">
              <button
                type="button"
                className="filter-sort-trigger-btn"
                onClick={() => setIsFilterDrawerOpen(true)}
                aria-label="Abrir panel de filtros y orden"
              >
                <SlidersHorizontal size={15} strokeWidth={2.2} className="filter-sort-icon" />
                <span className="filter-sort-text">Filtrar y ordenar</span>
                {activeFiltersCount > 0 && (
                  <span className="filter-sort-badge">{activeFiltersCount}</span>
                )}
              </button>
            </div>
          </div>

          {/* Visible Active Filter Chips above Grid */}
          {appliedFilters.length > 0 && (
            <div className="catalog-active-chips" aria-label="Filtros aplicados">
              {appliedFilters.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  className="catalog-active-chip"
                  onClick={chip.onRemove}
                  title={`Quitar filtro ${chip.label}`}
                >
                  <span>{chip.label}</span>
                  <X size={12} strokeWidth={2.5} aria-hidden="true" />
                </button>
              ))}
              <button type="button" className="catalog-clear-inline" onClick={resetFilters}>
                Limpiar todo
              </button>
            </div>
          )}

          {/* Products Grid */}
          {filteredCards.length > 0 ? (
            <div className="catalog-grid">
              {filteredCards.map((card) => (
                <ProductCard key={card.key} product={card.product} color={card.color} />
              ))}
            </div>
          ) : (
            <div className="catalog-empty-state">
              <div className="empty-icon-circle">
                <SlidersHorizontal size={28} />
              </div>
              <h3 className="empty-title">No hay productos con esa combinación</h3>
              <p className="empty-desc">
                Prueba quitando algún filtro para explorar todos los modelos disponibles de{' '}
                {brandData.name}.
              </p>
              <button type="button" className="empty-reset-btn" onClick={resetFilters}>
                Restablecer filtros
              </button>
            </div>
          )}
        </div>
      </section>

      {/* =========================================================================
          FILTER & SORT SLIDE-OVER DRAWER (OMRI PREMIUM STYLE)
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
        <div className="catalog-drawer-header">
          <h2 className="catalog-drawer-title">FILTRAR Y ORDENAR</h2>
          <div className="catalog-drawer-header-actions">
            {hasActiveFilters && (
              <button type="button" className="catalog-drawer-clear-btn" onClick={resetFilters}>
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

        <div className="catalog-drawer-body">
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

          {/* Ordenar por */}
          <FilterSection title="Ordenar por" isOpen={sortOpen} onToggle={() => setSortOpen(!sortOpen)}>
            {SORT_OPTIONS.map((opt) => (
              <label key={opt.id} className="filter-checkbox-label">
                <input
                  type="radio"
                  name="drawer-sort"
                  className="filter-checkbox-input"
                  checked={sortBy === opt.id}
                  onChange={() => setSortBy(opt.id)}
                />
                <span className="filter-custom-checkbox filter-custom-radio" />
                <span className="filter-checkbox-text">{opt.label}</span>
              </label>
            ))}
          </FilterSection>

          {/* Disponibilidad */}
          <FilterSection
            title="Disponibilidad"
            isOpen={availOpen}
            onToggle={() => setAvailOpen(!availOpen)}
          >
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

          {/* Colección */}
          <FilterSection
            title="Colección"
            isOpen={categoryOpen}
            onToggle={() => setCategoryOpen(!categoryOpen)}
          >
            <label className="filter-checkbox-label">
              <input
                type="radio"
                name="drawer-category"
                className="filter-checkbox-input"
                checked={!selectedCategory}
                onChange={() => setSelectedCategory('Todos')}
              />
              <span className="filter-custom-checkbox filter-custom-radio" />
              <span className="filter-checkbox-text">Todas ({allBrandCards.length})</span>
            </label>
            {orderedCategories.map((category) => {
              const count = categoryCounts.get(category.slug) || 0;
              if (count === 0) return null;
              const clean = cleanCategoryName(category.name, category.slug);
              return (
                <label key={category.slug} className="filter-checkbox-label">
                  <input
                    type="radio"
                    name="drawer-category"
                    className="filter-checkbox-input"
                    checked={selectedCategory === category.name}
                    onChange={() => setSelectedCategory(category.name)}
                  />
                  <span className="filter-custom-checkbox filter-custom-radio" />
                  <span className="filter-checkbox-text">
                    {clean} ({count})
                  </span>
                </label>
              );
            })}
          </FilterSection>

          {/* Género */}
          {genderFacet.length > 1 && (
            <FilterSection
              title="Género"
              isOpen={genderOpen}
              onToggle={() => setGenderOpen(!genderOpen)}
            >
              <label className="filter-checkbox-label">
                <input
                  type="radio"
                  name="drawer-gender"
                  className="filter-checkbox-input"
                  checked={selectedGender === 'all'}
                  onChange={() => setSelectedGender('all')}
                />
                <span className="filter-custom-checkbox filter-custom-radio" />
                <span className="filter-checkbox-text">Todos ({categoryCards.length})</span>
              </label>
              {genderFacet.map((g) => (
                <label key={g.id} className="filter-checkbox-label">
                  <input
                    type="radio"
                    name="drawer-gender"
                    className="filter-checkbox-input"
                    checked={selectedGender === g.id}
                    onChange={() => setSelectedGender(g.id)}
                  />
                  <span className="filter-custom-checkbox filter-custom-radio" />
                  <span className="filter-checkbox-text">
                    {g.label} ({g.count})
                  </span>
                </label>
              ))}
            </FilterSection>
          )}

          {/* Material de correa */}
          {strapFacet.length > 1 && (
            <FilterSection
              title="Material de correa"
              isOpen={strapOpen}
              onToggle={() => setStrapOpen(!strapOpen)}
            >
              <label className="filter-checkbox-label">
                <input
                  type="radio"
                  name="drawer-strap"
                  className="filter-checkbox-input"
                  checked={selectedStrap === 'all'}
                  onChange={() => setSelectedStrap('all')}
                />
                <span className="filter-custom-checkbox filter-custom-radio" />
                <span className="filter-checkbox-text">Todos</span>
              </label>
              {strapFacet.map((opt) => (
                <label key={opt.id} className="filter-checkbox-label">
                  <input
                    type="radio"
                    name="drawer-strap"
                    className="filter-checkbox-input"
                    checked={selectedStrap === opt.id}
                    onChange={() => setSelectedStrap(opt.id)}
                  />
                  <span className="filter-custom-checkbox filter-custom-radio" />
                  <span className="filter-checkbox-text">
                    {opt.label} ({opt.count})
                  </span>
                </label>
              ))}
            </FilterSection>
          )}

          {/* Resistencia al agua */}
          {waterFacet.length > 1 && (
            <FilterSection
              title="Resistencia al agua"
              isOpen={waterOpen}
              onToggle={() => setWaterOpen(!waterOpen)}
            >
              <label className="filter-checkbox-label">
                <input
                  type="radio"
                  name="drawer-water"
                  className="filter-checkbox-input"
                  checked={selectedWater === 'all'}
                  onChange={() => setSelectedWater('all')}
                />
                <span className="filter-custom-checkbox filter-custom-radio" />
                <span className="filter-checkbox-text">Todas</span>
              </label>
              {waterFacet.map((opt) => (
                <label key={opt.id} className="filter-checkbox-label">
                  <input
                    type="radio"
                    name="drawer-water"
                    className="filter-checkbox-input"
                    checked={selectedWater === opt.id}
                    onChange={() => setSelectedWater(opt.id)}
                  />
                  <span className="filter-custom-checkbox filter-custom-radio" />
                  <span className="filter-checkbox-text">
                    {opt.label} ({opt.count})
                  </span>
                </label>
              ))}
            </FilterSection>
          )}

          {/* Rango de precio */}
          <FilterSection
            title="Rango de precio"
            isOpen={priceOpen}
            onToggle={() => setPriceOpen(!priceOpen)}
          >
            {PRICE_RANGES.map((range) => (
              <label key={range.id} className="filter-checkbox-label">
                <input
                  type="radio"
                  name="drawer-price"
                  className="filter-checkbox-input"
                  checked={selectedPriceRange === range.id}
                  onChange={() => setSelectedPriceRange(range.id)}
                />
                <span className="filter-custom-checkbox filter-custom-radio" />
                <span className="filter-checkbox-text">
                  {range.label} ({priceFacetCounts.get(range.id) || 0})
                </span>
              </label>
            ))}
          </FilterSection>
        </div>

        <div className="catalog-drawer-footer">
          <button
            type="button"
            className="drawer-footer-submit-btn"
            onClick={() => setIsFilterDrawerOpen(false)}
          >
            <span>
              Ver {filteredCards.length} {filteredCards.length === 1 ? 'producto' : 'productos'}
            </span>
            <ArrowRight size={18} strokeWidth={2.4} />
          </button>
        </div>
      </aside>
    </main>
  );
}
