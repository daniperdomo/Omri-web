import React, { useState, useMemo } from 'react';
import { ChevronDown, ChevronUp, Minus } from 'lucide-react';
import ProductCard from './ProductCard';
import { BRANDS_DATA } from '../data/catalogData';

// Reusable accordion filter section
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
        {isOpen ? <Minus size={16} strokeWidth={2} /> : <ChevronDown size={16} strokeWidth={2} />}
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

export default function CatalogPage({ brandSlug = 'casio', initialCategory = 'Todos', onNavigateHome, onSelectProduct }) {
  const brandKey = brandSlug.toLowerCase();
  const brandData = BRANDS_DATA[brandKey] || BRANDS_DATA.casio;

  // Filter States
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || 'Todos');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [selectedPriceRange, setSelectedPriceRange] = useState('all');
  const [sortBy, setSortBy] = useState('featured');

  // Accordion open states
  const [availOpen, setAvailOpen] = useState(true);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);

  // Price brackets
  const priceRanges = [
    { id: 'all', label: 'Todos los precios' },
    { id: 'under-100', label: 'Menos de $100', min: 0, max: 100 },
    { id: '100-200', label: '$100 – $200', min: 100, max: 200 },
    { id: 'over-200', label: 'Más de $200', min: 200, max: 9999 },
  ];

  // Filtering and Sorting logic
  const filteredProducts = useMemo(() => {
    let list = [...brandData.products];

    if (selectedCategory && selectedCategory !== 'Todos') {
      list = list.filter(p => p.category.toLowerCase() === selectedCategory.toLowerCase());
    }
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
  }, [brandData, selectedCategory, onlyInStock, selectedPriceRange, sortBy]);

  const resetFilters = () => {
    setSelectedCategory('Todos');
    setOnlyInStock(false);
    setSelectedPriceRange('all');
    setSortBy('featured');
  };

  const hasActiveFilters = selectedCategory !== 'Todos' || onlyInStock || selectedPriceRange !== 'all';

  // Stock counts
  const inStockCount = brandData.products.filter(p => p.inStock).length;
  const outOfStockCount = brandData.products.filter(p => !p.inStock).length;

  return (
    <main className="catalog-page-wrapper">

      {/* Brand Logo Header */}
      <section className="catalog-logo-header">
        <div className="catalog-container">
          <div className="catalog-brand-logo-wrapper">
            <img
              src={brandKey === 'casio' ? '/logo-casio.jpg' : (brandKey === 'omri' ? '/logo-negro-omri.png' : (brandData.logo || '/logo-casio.jpg'))}
              alt={brandData.name}
              className="catalog-brand-logo-img"
            />
          </div>
        </div>
      </section>

      {/* Main Layout */}
      <section className="catalog-content-section">
        <div className="catalog-container catalog-layout-grid">

          {/* LEFT SIDEBAR */}
          <aside className="catalog-sidebar">

            {/* Header */}
            <div className="sidebar-top-header">
              <h2 className="sidebar-main-title">Filtros</h2>
              {hasActiveFilters && (
                <button className="sidebar-reset-btn" onClick={resetFilters}>Limpiar</button>
              )}
            </div>
            <div className="filter-divider" />

            {/* Availability */}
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

            {/* Category */}
            <FilterSection title="Tipo de producto" isOpen={categoryOpen} onToggle={() => setCategoryOpen(!categoryOpen)}>
              {brandData.subcategories.map((cat) => {
                const count = cat === 'Todos'
                  ? brandData.products.length
                  : brandData.products.filter(p => p.category.toLowerCase() === cat.toLowerCase()).length;
                return (
                  <label key={cat} className="filter-checkbox-label">
                    <input
                      type="checkbox"
                      className="filter-checkbox-input"
                      checked={selectedCategory === cat}
                      onChange={() => setSelectedCategory(cat)}
                    />
                    <span className="filter-custom-checkbox" />
                    <span className="filter-checkbox-text">{cat} ({count})</span>
                  </label>
                );
              })}
            </FilterSection>

            {/* Price */}
            <FilterSection title="Precio" isOpen={priceOpen} onToggle={() => setPriceOpen(!priceOpen)}>
              {priceRanges.map((range) => (
                <label key={range.id} className="filter-checkbox-label">
                  <input
                    type="radio"
                    name="price-range"
                    className="filter-checkbox-input"
                    checked={selectedPriceRange === range.id}
                    onChange={() => setSelectedPriceRange(range.id)}
                  />
                  <span className="filter-custom-checkbox filter-custom-radio" />
                  <span className="filter-checkbox-text">{range.label}</span>
                </label>
              ))}
            </FilterSection>

          </aside>

          {/* RIGHT COLUMN: PRODUCTS */}
          <section className="catalog-main-content">
            <div className="catalog-top-controls">
              <div className="catalog-count-badge">
                <span>{filteredProducts.length} {filteredProducts.length === 1 ? 'producto' : 'productos'}</span>
              </div>
              <div className="catalog-sort-wrapper">
                <label htmlFor="sort-dropdown" className="sort-label">Ordenar por:</label>
                <div className="sort-select-box">
                  <select
                    id="sort-dropdown"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="sort-select"
                  >
                    <option value="featured">Destacados</option>
                    <option value="price-asc">Menor precio</option>
                    <option value="price-desc">Mayor precio</option>
                    <option value="name-asc">Nombre (A-Z)</option>
                  </select>
                  <ChevronDown size={14} className="sort-chevron-icon" />
                </div>
              </div>
            </div>

            {filteredProducts.length > 0 ? (
              <div className="catalog-grid">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
                ))}
              </div>
            ) : (
              <div className="catalog-empty-state">
                <div className="empty-icon-circle">
                  <ChevronDown size={28} />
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
          </section>

        </div>
      </section>
    </main>
  );
}
