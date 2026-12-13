import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import { availabilityOf } from '../lib/availability';
import { searchProducts, useCatalog } from '../lib/catalog';
import { Link, navigate, productPath } from '../lib/router';

const MAX_RESULTS = 8;

export default function SearchOverlay({ onClose }) {
  const catalog = useCatalog();
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  const results = useMemo(
    () => (catalog.status === 'ready' ? searchProducts(catalog.data, query, MAX_RESULTS) : []),
    [catalog, query],
  );

  useEffect(() => {
    inputRef.current?.focus();
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (results.length === 0) return;
    onClose();
    navigate(productPath(results[0]));
  };

  const hasQuery = query.trim().length > 0;

  return createPortal(
    <div className="search-overlay" role="dialog" aria-modal="true" aria-label="Buscar productos">
      <div className="search-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="search-panel">
        <form className="search-form" onSubmit={handleSubmit} role="search">
          <Search size={20} strokeWidth={2} className="search-form-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            className="search-input"
            placeholder="Busca por nombre, modelo o SKU"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Buscar productos"
            autoComplete="off"
            enterKeyHint="search"
          />
          <button type="button" className="search-close-btn" onClick={onClose} aria-label="Cerrar búsqueda">
            <X size={20} strokeWidth={2} />
          </button>
        </form>

        <div className="search-results" aria-live="polite">
          {catalog.status === 'loading' && hasQuery && <p className="search-message">Cargando catálogo…</p>}
          {catalog.status === 'error' && <p className="search-message">No pudimos cargar el catálogo.</p>}
          {catalog.status === 'ready' && hasQuery && results.length === 0 && (
            <p className="search-message">No encontramos productos para «{query.trim()}».</p>
          )}
          {results.length > 0 && (
            <ul className="search-result-list">
              {results.map((product) => (
                <li key={product.id}>
                  <Link to={productPath(product)} className="search-result" onClick={onClose}>
                    <span className="search-result-img-box">
                      {product.image && <img src={product.image} alt="" className="search-result-img" loading="lazy" decoding="async" />}
                    </span>
                    <span className="search-result-info">
                      <span className="search-result-meta">
                        {product.brandName} · {product.category}
                      </span>
                      <span className="search-result-title">{product.title}</span>
                      <span className="search-result-price">
                        {product.priceFormatted}
                        {!product.inStock && <span className="search-result-out"> · {availabilityOf(product).label}</span>}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
