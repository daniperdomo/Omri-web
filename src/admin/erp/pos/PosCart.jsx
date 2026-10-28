import { useState } from 'react';
import { Clock, Minus, Pause, Percent, Plus, ScanLine, Trash2, User, UserPlus, X } from 'lucide-react';
import { formatDoc } from '../format';
import { DiscountInput } from '../LineItems';
import { Alert } from '../../ui';
import { Modal } from './Modal';

export default function PosCart({
  sale,
  units,
  fmt,
  alt,
  onHand,
  canDiscount,
  cap,
  globalDiscount,
  setGlobalDiscount,
  setLines,
  error,
  onClearError,
  onCheckout,
  disabled,
  customer,
  onPickCustomer,
  onClearCustomer,
  meta,
  heldCount = 0,
  onHold,
  onShowHeld,
}) {
  const [discountRow, setDiscountRow] = useState(null);
  const [discountOpen, setDiscountOpen] = useState(false);

  const update = (vid, patch) => setLines((prev) => prev.map((l) => (l.variantId === vid ? { ...l, ...patch } : l)));
  const remove = (vid) => setLines((prev) => prev.filter((l) => l.variantId !== vid));
  const empty = sale.lines.length === 0;

  return (
    <section className="pos-cart" aria-label="Venta actual">
      <header className="pos-cart-head">
        <div className="pos-cart-head-row">
          <h2>
            Venta actual {units > 0 && <span className="pos-badge">{units}</span>}
          </h2>
          <div className="pos-cart-head-actions">
            {heldCount > 0 && (
              <button type="button" className="pos-btn pos-btn-sm" onClick={onShowHeld} title="Ventas en espera">
                <Clock size={15} /> En espera <span className="pos-badge">{heldCount}</span>
              </button>
            )}
            {customer ? (
              <span className="pos-customer-chip">
                <button type="button" onClick={onPickCustomer} title="Cambiar cliente">
                  <User size={15} />
                  <strong>{customer.name}</strong>
                  <span>{formatDoc(customer)}</span>
                </button>
                <button type="button" className="pos-customer-clear" onClick={onClearCustomer} aria-label="Quitar cliente" title="Quitar cliente">
                  <X size={14} />
                </button>
              </span>
            ) : (
              <button type="button" id="pos-customer" className="pos-btn pos-btn-sm" onClick={onPickCustomer}>
                <UserPlus size={15} /> Asignar cliente
              </button>
            )}
            {!empty && (
              <button type="button" className="pos-link" onClick={() => setLines([])}>
                Vaciar
              </button>
            )}
          </div>
        </div>
        {meta}
      </header>

      <div className="pos-cart-list">
        {empty ? (
          <div className="pos-cart-empty">
            <span className="pos-cart-empty-icon"><ScanLine size={22} /></span>
            <p>Busca un producto por nombre o SKU y pulsa Enter, o tócalo en el catálogo. Escribe 3*SKU para agregar varias unidades.</p>
          </div>
        ) : (
          sale.lines.map((r) => {
            const max = onHand(r.variantId);
            return (
              <div key={r.variantId} className="pos-line">
                <div className="pos-line-main">
                  <div className="pos-line-name">
                    <strong>{r.v.product}</strong>
                    <span>
                      {r.v.color ? `${r.v.color} · ` : ''}
                      {r.v.sku}
                    </span>
                  </div>
                  <div className="pos-stepper">
                    <button type="button" onClick={() => (r.quantity > 1 ? update(r.variantId, { quantity: r.quantity - 1 }) : remove(r.variantId))} aria-label="Restar">
                      <Minus size={15} />
                    </button>
                    <span aria-live="polite">{r.quantity}</span>
                    <button type="button" onClick={() => update(r.variantId, { quantity: r.quantity + 1 })} disabled={r.quantity >= max} aria-label="Sumar">
                      <Plus size={15} />
                    </button>
                  </div>
                  <span className="pos-line-unit">
                    <span>{fmt(r.v.price_usd)}</span>
                    <small>{alt(r.v.price_usd)}</small>
                  </span>
                  <span className="pos-line-total">
                    {r.discountUsd > 0 && <s>{fmt(r.gross)}</s>}
                    <strong>{fmt(r.net)}</strong>
                    <small>{alt(r.net)}</small>
                  </span>
                  <div className="pos-line-actions">
                    {canDiscount && (
                      <button
                        type="button"
                        className={`pos-icon-btn ${r.discountUsd > 0 || discountRow === r.variantId ? 'is-active' : ''}`}
                        onClick={() => setDiscountRow(discountRow === r.variantId ? null : r.variantId)}
                        aria-label={`Descuento de ${r.sku}`}
                        title="Descuento"
                      >
                        <Percent size={15} />
                      </button>
                    )}
                    <button type="button" className="pos-icon-btn" onClick={() => remove(r.variantId)} aria-label={`Quitar ${r.sku}`} title="Quitar">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                {discountRow === r.variantId && (
                  <div className="pos-line-discount">
                    <span>Descuento de este producto</span>
                    <DiscountInput value={r.discount} onChange={(discount) => update(r.variantId, { discount })} label={`Descuento de ${r.sku}`} />
                    {r.discountUsd > 0 && <span className="erp-discount-off">−{fmt(r.discountUsd)}</span>}
                    {cap != null && <span className="adm-muted adm-small">máx. {cap} %</span>}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <footer className="pos-cart-foot">
        <div className="pos-totals">
          <dl>
            <div>
              <dt>Subtotal</dt>
              <dd>{fmt(sale.gross)}</dd>
            </div>
            {sale.totalDiscount > 0 && (
              <div>
                <dt>Descuentos</dt>
                <dd className="erp-discount-off">−{fmt(sale.totalDiscount)}</dd>
              </div>
            )}
          </dl>
          <div className="pos-grand">
            <span>Total</span>
            <strong>{fmt(sale.total)}</strong>
            <small>{alt(sale.total)}</small>
          </div>
        </div>
        {sale.error && <p className="pos-error-line">{sale.error}</p>}
        <Alert onClose={onClearError}>{error}</Alert>
        <div className="pos-actions">
          <button type="button" className="pos-btn" onClick={onHold} disabled={empty} title="Pausar esta venta para atender a otro cliente">
            <Pause size={16} /> En espera
          </button>
          {canDiscount && (
            <button type="button" className={`pos-btn ${sale.globalDiscount > 0 ? 'is-active' : ''}`} onClick={() => setDiscountOpen(true)} disabled={empty}>
              <Percent size={16} /> Descuento
            </button>
          )}
          <button type="button" id="pos-checkout" className="pos-btn pos-btn-primary pos-btn-lg" onClick={onCheckout} disabled={empty || disabled}>
            Cobrar{!empty && ` · ${fmt(sale.total)}`}
          </button>
        </div>
      </footer>

      {discountOpen && (
        <Modal onClose={() => setDiscountOpen(false)} labelledBy="pos-discount-title">
          <h2 id="pos-discount-title">Descuento a toda la venta</h2>
          <p className="adm-muted">Se aplica sobre el subtotal{cap != null ? `. Tu máximo es ${cap} %.` : '.'}</p>
          <div className="pos-discount-quick">
            {[5, 10, 15, 20]
              .filter((p) => cap == null || p <= cap)
              .map((p) => (
                <button key={p} type="button" className="pos-btn" onClick={() => setGlobalDiscount({ type: 'pct', value: String(p) })}>
                  {p} %
                </button>
              ))}
            <DiscountInput id="pos-global-discount" value={globalDiscount} onChange={setGlobalDiscount} label="Descuento general" />
          </div>
          {sale.globalDiscount > 0 && <p className="erp-discount-off">−{fmt(sale.globalDiscount)}</p>}
          <div className="pos-modal-actions">
            <button type="button" className="pos-btn" onClick={() => { setGlobalDiscount({ type: 'pct', value: '' }); setDiscountOpen(false); }}>
              Quitar
            </button>
            <button type="button" className="pos-btn pos-btn-primary" onClick={() => setDiscountOpen(false)}>
              Listo
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
