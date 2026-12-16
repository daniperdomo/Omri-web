import React, { useState } from 'react';
import { ShoppingCart } from 'lucide-react';
import { availabilityOf, defaultVariant } from '../lib/availability';
import { addToCart } from '../lib/cart';
import { whatsappUrl } from '../lib/contact';
import {
  GENDER_LABELS,
  formatCardPresentation,
  formatVes,
} from '../lib/productMeta';
import { Link, productPath } from '../lib/router';
import { formatUsd } from '../lib/seo';

const MAX_VISIBLE_SWATCHES = 5;

function visibleSwatches(colors, pinnedColor) {
  if (colors.length <= MAX_VISIBLE_SWATCHES) {
    return { items: colors, extra: 0 };
  }
  const base = colors.slice(0, MAX_VISIBLE_SWATCHES);
  if (pinnedColor && !base.some((c) => c.id === pinnedColor.id)) {
    return {
      items: [pinnedColor, ...colors.slice(0, MAX_VISIBLE_SWATCHES - 1)],
      extra: colors.length - MAX_VISIBLE_SWATCHES,
    };
  }
  return { items: base, extra: colors.length - MAX_VISIBLE_SWATCHES };
}

function buildCardOrderUrl({ product, available, color, sku, path }) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://omrivzla.com';
  const lines = [
    available
      ? 'Hola, quiero pedir este producto:'
      : 'Hola, quiero saber cuándo estará disponible este producto:',
    `• Producto: ${product.title}`,
    color?.name && `• Color: ${color.name}`,
    sku && `• SKU: ${sku}`,
    available && `• Precio: ${formatUsd(product.price)}`,
    `${origin}${path}`,
  ].filter(Boolean);
  return whatsappUrl(lines.join('\n'));
}

export default function ProductCard({ product, color = null }) {
  // Hover previews a color. A click keeps it. A pinned color is the card's default.
  const [previewColor, setPreviewColor] = useState(null);
  const [chosenColor, setChosenColor] = useState(null);
  const selectedColor = previewColor || chosenColor || color || (product.colors?.[0] ?? null);

  const activeVariant = selectedColor || defaultVariant(product) || product.variants?.[0] || null;
  const variantImages = activeVariant?.images || [];
  const currentImage = selectedColor?.image || product.image;
  const secondaryImage =
    variantImages.length > 1
      ? variantImages.find((img) => img.url && img.url !== currentImage)?.url || null
      : null;

  const linkColor = color || chosenColor || previewColor ? selectedColor : null;
  const detailPath = productPath(product, linkColor);
  // Sin color fijado ni elegido, la tarjeta representa al producto entero.
  const status = availabilityOf(product, product.colors ? linkColor : defaultVariant(product));
  const available = status.key === 'disponible';

  const { eyebrow, displayTitle } = formatCardPresentation(
    product,
    color ? selectedColor : null,
  );
  const genderLabel =
    product.brand === 'casio' && product.gender ? GENDER_LABELS[product.gender] || null : null;
  const vesText = formatVes(product.priceVes);

  const orderHref = buildCardOrderUrl({
    product,
    available,
    color: selectedColor,
    sku: activeVariant?.sku,
    path: detailPath,
  });

  return (
    <article
      className={`nike-product-card ${!available ? 'out-of-stock' : ''} ${secondaryImage ? 'has-alt-img' : ''}`}
    >
      {/* Product Main Image Box */}
      <div className="nike-card-image-box">
        {/* Top badges: Gender anchored top-left, status/editorial badge top-right */}
        <div className="omri-card-top-badges">
          {genderLabel ? (
            <span className={`omri-card-gender omri-card-gender--${product.gender}`}>
              {genderLabel}
            </span>
          ) : (
            <span />
          )}

          {product.badge ? (
            <span className="omri-card-badge omri-card-badge--cream">{product.badge}</span>
          ) : !available ? (
            <span className={`omri-card-badge omri-card-badge--${status.tone}`}>
              {status.label}
            </span>
          ) : null}
        </div>

        {currentImage && (
          <img
            src={currentImage}
            alt={product.title || displayTitle}
            className="nike-product-img nike-product-img--primary"
            loading="lazy"
            decoding="async"
          />
        )}

        {secondaryImage && (
          <img
            src={secondaryImage}
            alt=""
            aria-hidden="true"
            className="nike-product-img nike-product-img--secondary"
            loading="lazy"
            decoding="async"
          />
        )}
      </div>

      {/* Product Information Details */}
      <div className="nike-card-details">
        {eyebrow && (
          <div className="omri-card-eyebrow">
            <span className="omri-card-collection">{eyebrow}</span>
          </div>
        )}

        {/* Product Title — its link covers the whole card */}
        <h3 className="nike-card-title">
          <Link to={detailPath} className="nike-card-link">
            {displayTitle}
          </Link>
        </h3>

        {/* Solid Color Swatches */}
        {product.colors && product.colors.length > 1 && (() => {
          const { items, extra } = visibleSwatches(product.colors, chosenColor || color);
          return (
            <div
              className="product-color-swatches"
              aria-label="Colores disponibles"
              onMouseLeave={() => setPreviewColor(null)}
            >
              {items.map((swatch) => {
                const isSelected = selectedColor?.id === swatch.id;
                const swatchStatus = availabilityOf(product, swatch);
                const unavailable = swatchStatus.key !== 'disponible';
                const label = unavailable ? `${swatch.name} · ${swatchStatus.label}` : swatch.name;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    className={`color-swatch-circle ${isSelected ? 'active' : ''} ${unavailable ? 'is-unavailable' : ''}`}
                    style={{ backgroundColor: swatch.hex }}
                    onClick={() => setChosenColor(swatch)}
                    onMouseEnter={() => setPreviewColor(swatch)}
                    aria-label={`Color ${label}`}
                    aria-pressed={isSelected}
                    title={label}
                  />
                );
              })}
              {extra > 0 && (
                <Link
                  to={detailPath}
                  className="color-swatch-more"
                  aria-label={`Ver ${extra} colores más`}
                  title={`Ver los ${product.colors.length} colores`}
                >
                  +{extra}
                </Link>
              )}
            </div>
          );
        })()}

        {/* Price Block & Availability — compact right below title */}
        <div className="omri-card-footer">
          <div className="omri-card-price-row">
            <p className="nike-card-price">
              {product.priceFormatted || `$${Number(product.price).toFixed(2)} USD`}
            </p>
            <span className={`nike-card-status status-${status.tone}`}>
              <span className="omri-status-dot" aria-hidden="true" />
              {status.label}
            </span>
          </div>
          {vesText && <p className="omri-card-ves">{vesText}</p>}
        </div>

        {/* Add to Cart / Consult CTA pinned cleanly to bottom of row */}
        <div className="omri-card-cta-wrap">
          {available ? (
            <button
              type="button"
              className="omri-card-cta-btn"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                addToCart(product, selectedColor, 1);
              }}
            >
              <ShoppingCart size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>Agregar al carrito</span>
            </button>
          ) : (
            <a
              href={orderHref}
              target="_blank"
              rel="noopener noreferrer"
              className="omri-card-cta-btn is-secondary"
              onClick={(e) => e.stopPropagation()}
            >
              <span>Consultar</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
