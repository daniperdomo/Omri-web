import React, { useState } from 'react';

// Formats price: removes " USD" and decimal places → "$129.00 USD" → "$129"
function formatPrice(product) {
  const raw = product.priceFormatted || `$${product.price}`;
  return raw
    .replace(/\s*USD/gi, '')          // remove "USD"
    .replace(/\.00$/, '')             // remove ".00"
    .replace(/\.\d+$/, '')            // remove any other decimals
    .trim();
}

export default function ProductCard({ product, onSelect }) {
  // If product has colors, default to the first color
  const [selectedColor, setSelectedColor] = useState(
    product.colors && product.colors.length > 0 ? product.colors[0] : null
  );

  // Dynamic image based on selected color variant — TEST: force CT-TERRA58
  const currentImage = '/CT-TERRA58.webp';

  return (
    <article
      className={`nike-product-card ${!product.inStock ? 'out-of-stock' : ''}`}
      onClick={() => onSelect && onSelect(product)}
      style={{ cursor: onSelect ? 'pointer' : 'default' }}
    >
      {/* Product Main Image Box */}
      <div className="nike-card-image-box">
        <img
          src={currentImage}
          alt={`${product.title} ${selectedColor ? `- ${selectedColor.name}` : ''}`}
          className="nike-product-img"
          loading="lazy"
        />
      </div>

      {/* Product Information Details */}
      <div className="nike-card-details">
        {/* Price — First and prominent */}
        <p className="nike-card-price">
          {formatPrice(product)}
        </p>

        {/* Product Title */}
        <h3 className="nike-card-title">
          {product.title}
        </h3>

        {/* Out of stock indicator only */}
        {!product.inStock && (
          <span className="nike-card-status status-out">Agotado</span>
        )}

        {/* Solid Color Swatches — at the bottom of the card */}
        {product.colors && product.colors.length > 1 && (
          <div className="product-color-swatches" aria-label="Colores disponibles">
            {product.colors.map((color) => {
              const isSelected = selectedColor?.id === color.id;
              return (
                <button
                  key={color.id}
                  type="button"
                  className={`color-swatch-circle ${isSelected ? 'active' : ''}`}
                  style={{ backgroundColor: color.hex }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedColor(color);
                  }}
                  onMouseEnter={() => setSelectedColor(color)}
                  aria-label={`Color ${color.name}`}
                  title={color.name}
                />
              );
            })}
          </div>
        )}
      </div>
    </article>
  );
}
