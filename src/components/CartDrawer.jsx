import React, { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, Minus, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import { availabilityOf, defaultVariant } from '../lib/availability';
import {
  closeCart,
  removeFromCart,
  updateCartQuantity,
  useCart,
} from '../lib/cart';
import { findProductBySlug, useCatalog } from '../lib/catalog';
import { formatVes } from '../lib/productMeta';
import { Link, navigate } from '../lib/router';
import { formatUsd } from '../lib/seo';

function distributorLineFor(items) {
  const brands = new Set(items.map((item) => (item.brand || '').toLowerCase()));
  const hasCasio = brands.has('casio');
  const hasCubitt = brands.has('cubitt');
  if (hasCasio && hasCubitt) {
    return 'Distribuidores autorizados de Casio y Cubitt: productos originales';
  }
  if (hasCasio) {
    return 'Distribuidores autorizados de Casio: productos originales';
  }
  if (hasCubitt) {
    return 'Distribuidores autorizados de Cubitt: productos originales';
  }
  return 'Productos 100% originales con respaldo Omri';
}

function itemProductUrl(item) {
  const base = `/producto/${encodeURIComponent(item.slug)}`;
  return item.colorId ? `${base}?color=${encodeURIComponent(item.colorId)}` : base;
}

export default function CartDrawer() {
  const { items, isOpen } = useCart();
  const catalog = useCatalog();

  const rate = catalog.status === 'ready' ? catalog.data.rate : null;

  const hydratedItems = useMemo(() => {
    return items.map((item) => {
      const live =
        catalog.status === 'ready' ? findProductBySlug(catalog.data, item.slug) : null;
      const liveVariant = live
        ? live.variants?.find(
            (v) =>
              (item.variantId && v.id === item.variantId) ||
              (item.colorId && v.id === item.colorId) ||
              (item.sku && v.sku === item.sku),
          ) ||
          defaultVariant(live) ||
          live.variants?.[0] ||
          null
        : null;
      const status =
        catalog.status === 'ready'
          ? live
            ? availabilityOf(live, liveVariant)
            : { key: 'agotado', label: 'No disponible', tone: 'out' }
          : { key: 'disponible', label: 'Disponible', tone: 'in' };
      const unitUsd = live ? Number(live.price) : Number(item.priceUsd);
      const lineUsd = unitUsd * item.quantity;
      const lineVes = rate ? lineUsd * rate : null;
      return {
        ...item,
        variantId: item.variantId || liveVariant?.id || null,
        available: status.key === 'disponible',
        statusLabel: status.label,
        unitUsd,
        lineUsd,
        lineVes,
      };
    });
  }, [items, catalog, rate]);

  const hasUnavailable = useMemo(
    () => hydratedItems.some((item) => !item.available),
    [hydratedItems],
  );

  const totalItems = useMemo(
    () => hydratedItems.reduce((sum, item) => sum + item.quantity, 0),
    [hydratedItems],
  );

  const subtotalUsd = useMemo(
    () => hydratedItems.reduce((sum, item) => sum + item.lineUsd, 0),
    [hydratedItems],
  );

  const subtotalVes = rate ? subtotalUsd * rate : null;

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeCart();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handleCheckout = () => {
    if (hydratedItems.length === 0 || hasUnavailable) return;
    closeCart();
    navigate('/pagar');
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      <div
        className={`omri-cart-overlay ${isOpen ? 'is-open' : ''}`}
        onClick={closeCart}
        aria-hidden="true"
      />

      <aside
        className={`omri-cart-drawer ${isOpen ? 'is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Mi carrito"
        aria-hidden={!isOpen}
      >
        {/* Minimal Header */}
        <div className="omri-cart-header">
          <h2 className="omri-cart-title">
            Mi carrito{totalItems > 0 ? ` (${totalItems})` : ''}
          </h2>
          <button
            type="button"
            className="omri-cart-close-btn"
            onClick={closeCart}
            aria-label="Cerrar carrito"
          >
            <X size={20} strokeWidth={1.8} />
          </button>
        </div>

        {hydratedItems.length > 0 ? (
          <>
            <div className="omri-cart-scroll">
              {/* Products First */}
              <ul className="omri-cart-list">
                {hydratedItems.map((item) => {
                  const href = itemProductUrl(item);
                  const lineVesText = formatVes(item.lineVes);
                  return (
                    <li key={item.key} className="omri-cart-item">
                      <Link
                        to={href}
                        className="omri-cart-item__media"
                        onClick={closeCart}
                        aria-label={item.fullTitle || item.displayTitle}
                      >
                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.fullTitle || item.displayTitle}
                            loading="lazy"
                            decoding="async"
                          />
                        )}
                      </Link>

                      <div className="omri-cart-item__content">
                        <div className="omri-cart-item__head">
                          <Link
                            to={href}
                            className="omri-cart-item__name"
                            onClick={closeCart}
                          >
                            {item.displayTitle}
                          </Link>
                          {item.colorName && (
                            <span className="omri-cart-item__color">{item.colorName}</span>
                          )}
                          {!item.available && (
                            <span className="omri-cart-item__unavail">{item.statusLabel}</span>
                          )}
                          <span className="omri-cart-item__usd">{formatUsd(item.lineUsd)}</span>
                          {lineVesText && (
                            <span className="omri-cart-item__ves">{lineVesText}</span>
                          )}
                        </div>

                        <div className="omri-cart-item__controls">
                          <div className="omri-cart-qty">
                            <button
                              type="button"
                              className="omri-cart-qty__btn"
                              onClick={() => updateCartQuantity(item.key, item.quantity - 1)}
                              aria-label="Disminuir cantidad"
                            >
                              <Minus size={12} strokeWidth={2} />
                            </button>
                            <span className="omri-cart-qty__val">{item.quantity}</span>
                            <button
                              type="button"
                              className="omri-cart-qty__btn"
                              onClick={() => updateCartQuantity(item.key, item.quantity + 1)}
                              aria-label="Aumentar cantidad"
                            >
                              <Plus size={12} strokeWidth={2} />
                            </button>
                          </div>

                          <button
                            type="button"
                            className="omri-cart-item__remove"
                            onClick={() => removeFromCart(item.key)}
                            aria-label={`Quitar ${item.displayTitle}`}
                            title="Quitar producto"
                          >
                            <Trash2 size={15} strokeWidth={1.7} />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Dynamic Omri Guarantee & Delivery Info */}
              <div className="omri-cart-info-footer">
                <ul className="omri-cart-policies">
                  <li>
                    <Check size={14} strokeWidth={2.3} aria-hidden="true" />
                    <span>{distributorLineFor(hydratedItems)}</span>
                  </li>
                  <li>
                    <Check size={14} strokeWidth={2.3} aria-hidden="true" />
                    <span>Garantía de 1 año</span>
                  </li>
                  <li>
                    <Check size={14} strokeWidth={2.3} aria-hidden="true" />
                    <span>Delivery en Puerto Ordaz y envíos a toda Venezuela</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Sticky Bottom Summary & Checkout Actions */}
            <div className="omri-cart-bottom-summary">
              <div className="omri-cart-subtotal-row">
                <span className="omri-cart-subtotal-label">Subtotal</span>
                <div className="omri-cart-subtotal-values">
                  <span className="omri-cart-subtotal-usd">{formatUsd(subtotalUsd)}</span>
                  {subtotalVes != null && (
                    <span className="omri-cart-subtotal-ves">{formatVes(subtotalVes)}</span>
                  )}
                </div>
              </div>

              {hasUnavailable && (
                <div className="omri-cart-unavail-note" role="alert">
                  <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
                  <span>Quita los productos agotados para continuar al pago.</span>
                </div>
              )}

              <div className="omri-cart-cta-stack">
                <button
                  type="button"
                  className="omri-cart-btn-primary"
                  onClick={handleCheckout}
                  disabled={hasUnavailable}
                >
                  Ir a pagar
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="omri-cart-empty">
            <div className="omri-cart-empty__icon">
              <ShoppingCart size={26} strokeWidth={1.6} />
            </div>
            <h3 className="omri-cart-empty__title">Tu carrito está vacío</h3>
            <p className="omri-cart-empty__desc">
              Explora nuestras colecciones y agrega tus modelos favoritos.
            </p>
            <div className="omri-cart-empty__links">
              <Link to="/casio" className="omri-cart-empty__btn" onClick={closeCart}>
                Explorar Casio
              </Link>
              <Link
                to="/cubitt"
                className="omri-cart-empty__btn is-outline"
                onClick={closeCart}
              >
                Explorar Cubitt
              </Link>
            </div>
          </div>
        )}
      </aside>
    </>,
    document.body,
  );
}
