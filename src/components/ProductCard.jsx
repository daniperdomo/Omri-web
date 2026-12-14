import React, { useState } from 'react';
import { availabilityOf, defaultVariant } from '../lib/availability';
import { Link, productPath } from '../lib/router';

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

// Formats price: removes " USD" and decimal places → "$129.00 USD" → "$129"
function formatPrice(product) {
  const raw = product.priceFormatted || `$${product.price}`;
  return raw
    .replace(/\s*USD/gi, '')          // remove "USD"
    .replace(/\.00$/, '')             // remove ".00"
    .replace(/\.\d+$/, '')            // remove any other decimals
    .trim();
}

export default function ProductCard({ product, color = null }) {
  // Hover previews a color. A click keeps it. A pinned color is the card's default.
  const [previewColor, setPreviewColor] = useState(null);
  const [chosenColor, setChosenColor] = useState(null);
  const selectedColor = previewColor || chosenColor || color || (product.colors?.[0] ?? null);

  const currentImage = selectedColor?.image || product.image;
  const title = color && selectedColor ? `${product.title} – ${selectedColor.name}` : product.title;
  const linkColor = color || chosenColor || previewColor ? selectedColor : null;
  // Sin color fijado ni elegido, la tarjeta representa al producto entero.
  const status = availabilityOf(product, product.colors ? linkColor : defaultVariant(product));

  return (
    <article className={`nike-product-card ${status.key !== 'disponible' ? 'out-of-stock' : ''}`}>
      {/* Product Main Image Box */}
      <div className="nike-card-image-box">
        {currentImage && (
          <img
            src={currentImage}
            alt={title}
            className="nike-product-img"
            loading="lazy"
            decoding="async"
          />
        )}
      </div>

      {/* Product Information Details */}
      <div className="nike-card-details">
        {/* Price — First and prominent */}
        <p className="nike-card-price">
          {formatPrice(product)}
        </p>

        {/* Product Title — its link covers the whole card */}
        <h3 className="nike-card-title">
          <Link to={productPath(product, linkColor)} className="nike-card-link">
            {title}
          </Link>
        </h3>

        <span className={`nike-card-status status-${status.tone}`}>{status.label}</span>

        {/* Solid Color Swatches — at the bottom of the card */}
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
                  to={productPath(product, linkColor)}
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
      </div>
    </article>
  );
}
