import React, { useState } from 'react';
import { Link, productPath } from '../lib/router';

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
  // If product has colors, default to the first color. A pinned color is its own card.
  const [hoveredColor, setHoveredColor] = useState(null);
  const selectedColor = color || hoveredColor || (product.colors?.[0] ?? null);

  const currentImage = selectedColor?.image || product.image;
  const title = color ? `${product.title} – ${color.name}` : product.title;

  return (
    <article className={`nike-product-card ${!product.inStock ? 'out-of-stock' : ''}`}>
      {/* Product Main Image Box */}
      <div className="nike-card-image-box">
        {currentImage && (
          <img
            src={currentImage}
            alt={title}
            className="nike-product-img"
            loading="lazy"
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
          <Link to={productPath(product, color)} className="nike-card-link">
            {title}
          </Link>
        </h3>

        {/* Out of stock indicator only */}
        {!product.inStock && (
          <span className="nike-card-status status-out">Agotado</span>
        )}

        {/* Solid Color Swatches — at the bottom of the card */}
        {product.colors && product.colors.length > 1 && (
          <div className="product-color-swatches" aria-label="Colores disponibles">
            {product.colors.map((swatch) => {
              const isSelected = selectedColor?.id === swatch.id;
              if (color) {
                return (
                  <span
                    key={swatch.id}
                    className={`color-swatch-circle color-swatch-circle--static ${isSelected ? 'active' : ''}`}
                    style={{ backgroundColor: swatch.hex }}
                    title={swatch.name}
                  />
                );
              }
              return (
                <button
                  key={swatch.id}
                  type="button"
                  className={`color-swatch-circle ${isSelected ? 'active' : ''}`}
                  style={{ backgroundColor: swatch.hex }}
                  onClick={() => setHoveredColor(swatch)}
                  onMouseEnter={() => setHoveredColor(swatch)}
                  aria-label={`Color ${swatch.name}`}
                  title={swatch.name}
                />
              );
            })}
          </div>
        )}
      </div>
    </article>
  );
}
