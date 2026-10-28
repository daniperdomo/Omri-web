import { useState } from 'react';
import { ScanLine, Watch } from 'lucide-react';

// Busca por nombre o SKU. "3*SKU" + Enter agrega 3 unidades; Enter sin
// cantidad agrega el primer resultado (coincidencia exacta de SKU primero, como un lector).
function parseQuery(text) {
  const match = text.match(/^\s*(\d+)\s*\*\s*(.*)$/);
  return match ? { quantity: Math.max(1, Number(match[1])), term: match[2] } : { quantity: 1, term: text };
}

export default function PosCatalog({ variants, onHand, lines, fmt, alt, onAdd }) {
  const [query, setQuery] = useState('');
  const [brand, setBrand] = useState('all');

  const brands = [...new Set(variants.map((v) => v.brand))];
  const { quantity, term } = parseQuery(query);
  const q = term.trim().toLowerCase();
  const inCart = (vid) => lines.find((l) => l.variantId === vid)?.quantity ?? 0;
  const left = (vid) => onHand(vid) - inCart(vid);

  const results = variants
    .filter((v) => brand === 'all' || v.brand === brand)
    .filter((v) => !q || v.product.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q))
    .sort((a, b) => (a.sku.toLowerCase() === q ? -1 : 0) - (b.sku.toLowerCase() === q ? -1 : 0) || (left(a.id) <= 0) - (left(b.id) <= 0));

  const onKeyDown = (e) => {
    if (e.key === 'Escape') setQuery('');
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const first = results.find((v) => left(v.id) > 0);
    if (q && first) {
      onAdd(first, quantity);
      setQuery('');
    }
  };

  return (
    <section className="pos-catalog" aria-label="Catálogo">
      <div className="pos-catalog-toolbar">
        <div className="pos-search">
          <ScanLine size={18} />
          <input
            id="pos-search"
            type="search"
            autoFocus
            autoComplete="off"
            placeholder="Nombre o SKU… (3*SKU agrega 3)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
      </div>

      {brands.length > 1 && (
        <div className="pos-chips" role="radiogroup" aria-label="Marca">
          {[['all', 'Todos'], ...brands.map((b) => [b, b])].map(([value, label]) => (
            <button key={value} type="button" role="radio" aria-checked={brand === value} className={brand === value ? 'is-active' : ''} onClick={() => setBrand(value)}>
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="pos-grid">
        {results.length === 0 && <p className="pos-empty-note">Ningún producto coincide con «{term.trim()}».</p>}
        {results.map((v) => {
          const available = left(v.id);
          const out = available <= 0;
          return (
            <button key={v.id} type="button" className="pos-product" disabled={out} onClick={() => onAdd(v)}>
              <span className="pos-product-img">
                {v.image ? <img src={v.image} alt="" loading="lazy" /> : <Watch size={28} strokeWidth={1.5} />}
              </span>
              <span className="pos-product-name">{v.product}</span>
              <span className="pos-product-meta">
                {v.hex && <i style={{ background: v.hex }} />}
                {v.color ? `${v.color} · ` : ''}
                {v.sku}
              </span>
              <span className="pos-product-foot">
                <span className="pos-product-price">
                  <strong>{fmt(v.price_usd)}</strong>
                  <small>{alt(v.price_usd)}</small>
                </span>
                <span className={out ? 'is-out' : ''}>{out ? (onHand(v.id) > 0 ? 'En la venta' : 'Agotado') : `${available} u.`}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
