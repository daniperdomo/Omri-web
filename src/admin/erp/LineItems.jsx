import { useRef, useState } from 'react';
import { Minus, Plus, Search, X } from 'lucide-react';
import { Alert } from '../ui';
import { money } from './format';

const MAX_RESULTS = 8;

// Buscador de productos por nombre o SKU. `availableFor` indica las unidades
// disponibles de cada variante; con `requireStock` las que no tienen se ven pero no se eligen.
export function ProductSearch({ variants, availableFor, onPick, requireStock = true, detail = (v) => money(v.price_usd) }) {
  const inputRef = useRef(null);
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const blocked = (v) => requireStock && availableFor(v.id) <= 0;
  const q = term.trim().toLowerCase();
  const results = q
    ? variants
        .filter((v) => v.product.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q))
        .sort((a, b) => blocked(a) - blocked(b))
        .slice(0, MAX_RESULTS)
    : [];

  const pick = (v) => {
    if (blocked(v)) return;
    onPick(v);
    setTerm('');
    setActive(0);
    inputRef.current?.focus();
  };

  const onKeyDown = (e) => {
    if (!results.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(results[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="erp-combo">
      <div className="erp-search">
        <Search size={16} />
        <input
          ref={inputRef}
          id="line-search"
          type="search"
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls="line-search-results"
          autoComplete="off"
          placeholder="Escribe el nombre o el SKU del producto…"
          value={term}
          onChange={(e) => {
            setTerm(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
      </div>
      {open && q && (
        <ul className="erp-combo-list" id="line-search-results" role="listbox">
          {results.length === 0 && <li className="erp-combo-empty">Ningún producto coincide con «{term.trim()}».</li>}
          {results.map((v, i) => {
            const left = availableFor(v.id);
            const off = blocked(v);
            return (
              <li
                key={v.id}
                role="option"
                aria-selected={i === active}
                aria-disabled={off}
                className={`${i === active ? 'is-active' : ''} ${off ? 'is-disabled' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(v);
                }}
                onMouseEnter={() => setActive(i)}
              >
                <SkuCell variant={v} />
                <span className="erp-combo-price">{detail(v)}</span>
                <span className={`adm-small ${left <= 0 && requireStock ? 'erp-text-danger' : 'adm-muted'}`}>
                  {left <= 0 && requireStock ? 'Sin stock' : `${left} disp.`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function SkuCell({ variant }) {
  return (
    <div className="erp-sku-cell">
      <strong>{variant.sku}</strong>
      <span className="adm-muted adm-small">
        {variant.product}
        {variant.color ? ` · ${variant.color}` : ''}
      </span>
    </div>
  );
}

export function QtyStepper({ value, onChange, min = 1, max = Infinity, label }) {
  const set = (raw) => {
    const n = Math.floor(Number(raw));
    onChange(Number.isFinite(n) ? Math.max(min, Math.min(n, max)) : min);
  };
  return (
    <div className="erp-stepper">
      <button type="button" onClick={() => set(value - 1)} disabled={value <= min} aria-label="Restar">
        <Minus size={14} />
      </button>
      <input
        type="number"
        min={min}
        max={Number.isFinite(max) ? max : undefined}
        value={value}
        onChange={(e) => set(e.target.value)}
        onFocus={(e) => e.target.select()}
        aria-label={label}
      />
      <button type="button" onClick={() => set(value + 1)} disabled={value >= max} aria-label="Sumar">
        <Plus size={14} />
      </button>
    </div>
  );
}

export function RemoveLine({ sku, onClick }) {
  return (
    <button type="button" className="erp-icon-btn" onClick={onClick} aria-label={`Quitar ${sku}`}>
      <X size={16} />
    </button>
  );
}

// Pie común de los documentos: totales a la derecha, error y botón principal (opcionales).
export function LinesFooter({ totals, error, onClearError, action, onAction, disabled, actionId, children }) {
  const last = totals.length - 1;
  return (
    <div className="erp-lines-footer">
      {children}
      <dl className="erp-lines-totals">
        {totals.map(([label, value], i) => (
          <div key={label} className={i === last ? 'erp-lines-total' : undefined}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {onClearError && <Alert onClose={onClearError}>{error}</Alert>}
      {action && (
        <button type="button" id={actionId} className="adm-btn adm-btn-primary erp-btn-lg" onClick={onAction} disabled={disabled}>
          {action}
        </button>
      )}
    </div>
  );
}

// Descuento en % o en $. value: { type: 'pct' | 'usd', value: texto }
export function DiscountInput({ value, onChange, label, id }) {
  const type = value?.type ?? 'pct';
  return (
    <div className="erp-discount-input">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        placeholder="0"
        value={value?.value ?? ''}
        onChange={(e) => onChange({ type, value: e.target.value })}
        aria-label={label}
      />
      <button
        type="button"
        onClick={() => onChange({ type: type === 'pct' ? 'usd' : 'pct', value: value?.value ?? '' })}
        aria-label={type === 'pct' ? 'Cambiar a monto en dólares' : 'Cambiar a porcentaje'}
        title="Cambiar entre % y $"
      >
        {type === 'pct' ? '%' : '$'}
      </button>
    </div>
  );
}
