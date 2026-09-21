import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  Heart, 
  Package, 
  ShieldCheck, 
  RotateCcw, 
  ChevronDown, 
  Sparkles, 
  SlidersHorizontal,
  ZoomIn
} from 'lucide-react';
import { getProductSpecsAndFeatures } from '../data/productSpecs';

// Formats price: "$207.00 USD" or formatted string
function formatPrice(product) {
  if (product.priceFormatted) return product.priceFormatted;
  return `$${product.price}.00 USD`;
}

export default function ProductDetailPage({ product, onBack }) {
  const [selectedColor, setSelectedColor] = useState(
    product.colors && product.colors.length > 0 ? product.colors[0] : null
  );
  const [quantity, setQuantity] = useState(1);
  const [saved, setSaved] = useState(false);

  // Accordion collapsibles state
  const [isFeaturesOpen, setIsFeaturesOpen] = useState(false);
  const [isSpecsOpen, setIsSpecsOpen] = useState(false);

  // Use /CT-TERRA58.webp as the reference image
  const referenceImage = '/CT-TERRA58.webp';
  const [mainImage, setMainImage] = useState(referenceImage);
  const [selectedThumbId, setSelectedThumbId] = useState('angle-1');

  // Multiple angle options all using /CT-TERRA58.webp for testing
  const thumbnails = [
    { id: 'angle-1', image: referenceImage, label: 'Vista frontal' },
    { id: 'angle-2', image: referenceImage, label: 'Ángulo 45°' },
    { id: 'angle-3', image: referenceImage, label: 'Lateral perfil' },
    { id: 'angle-4', image: referenceImage, label: 'Bisel y corona' },
    { id: 'angle-5', image: referenceImage, label: 'Detalle de correa' },
    { id: 'angle-6', image: referenceImage, label: 'Perspectiva trasera' }
  ];

  useEffect(() => {
    setMainImage(referenceImage);
    setSelectedThumbId('angle-1');
    setSelectedColor(product.colors && product.colors.length > 0 ? product.colors[0] : null);
    setQuantity(1);
  }, [product]);

  const handleColorSelect = (color) => {
    setSelectedColor(color);
  };

  const handleThumbnailClick = (thumb) => {
    setSelectedThumbId(thumb.id);
    setMainImage(thumb.image);
  };

  // Retrieve rich features and specs
  const { features, specs } = getProductSpecsAndFeatures(product);

  const rawPriceNumber = typeof product.price === 'number' ? product.price : parseFloat(product.price || '207');
  const totalPriceFormatted = `$${(rawPriceNumber * quantity).toFixed(2)}`;

  return (
    <main className="pdp-page-wrapper">
      <div className="pdp-page-container">

        {/* ── Back to Catalog Action ── */}
        <button 
          type="button" 
          className="pdp-back-btn" 
          onClick={onBack} 
          aria-label="Volver al catálogo"
        >
          <ArrowLeft size={16} strokeWidth={2} />
          <span>Volver</span>
        </button>

        {/* ── GIANT UNIFIED PRODUCT MODAL / CONTAINER (Massive Canvas) ── */}
        <section className="pdp-giant-card" aria-label="Detalle del producto">
          <div className="pdp-card-grid">

            {/* ── LEFT COLUMN: Giant Gallery (Vertical thumbnails on left) ── */}
            <div className="pdp-gallery-col">

              {/* Thumbnails column on the left of main image */}
              {thumbnails.length > 1 && (
                <div className="pdp-thumbnails-col" aria-label="Galería de imágenes">
                  {thumbnails.map((thumb) => {
                    const isActive = selectedThumbId === thumb.id;
                    return (
                      <button
                        key={thumb.id}
                        type="button"
                        className={`pdp-thumb-btn ${isActive ? 'active' : ''}`}
                        onClick={() => handleThumbnailClick(thumb)}
                        aria-label={thumb.label}
                        title={thumb.label}
                      >
                        <img src={thumb.image} alt={thumb.label} className="pdp-thumb-img" />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Main image surface */}
              <div className="pdp-main-image-surface">
                <img
                  src={mainImage}
                  alt={`${product.title}${selectedColor ? ` - ${selectedColor.name}` : ''}`}
                  className="pdp-main-img"
                />

                {/* Subtle zoom indicator badge */}
                <button type="button" className="pdp-zoom-btn" aria-label="Ampliar imagen">
                  <ZoomIn size={17} strokeWidth={2} />
                </button>
              </div>

            </div>

            {/* ── RIGHT COLUMN: Product Info, Purchasing & Collapsibles ── */}
            <div className="pdp-info-col">

              {/* Product Title */}
              <h1 className="pdp-title">{product.title}</h1>

              {/* Price Block */}
              <div className="pdp-price-block">
                <p className="pdp-price">{formatPrice(product)}</p>
                <p className="pdp-secondary-currency">Bs. {(rawPriceNumber * 849.56).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              </div>

              {/* SKU */}
              <p className="pdp-sku">SKU: {product.title?.includes('TERRA') ? 'CT-TERRA58' : `OMRI-${product.id || '01'}`}</p>

              {/* Color Selector (if available) */}
              {product.colors && product.colors.length > 0 && (
                <div className="pdp-color-section">
                  <p className="pdp-section-label">
                    Color: <span className="pdp-color-name">{selectedColor?.name}</span>
                  </p>
                  <div className="pdp-color-swatches">
                    {product.colors.map((color) => (
                      <button
                        key={color.id}
                        type="button"
                        className={`pdp-swatch-circle ${selectedColor?.id === color.id ? 'active' : ''}`}
                        style={{ backgroundColor: color.hex }}
                        onClick={() => handleColorSelect(color)}
                        aria-label={color.name}
                        title={color.name}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity Selector */}
              <div className="pdp-quantity-section">
                <p className="pdp-section-label">Cantidad:</p>
                <div className="pdp-quantity-control">
                  <button
                    type="button"
                    className="pdp-qty-btn"
                    onClick={() => setQuantity(q => Math.max(1, q - 1))}
                    aria-label="Reducir cantidad"
                  >
                    −
                  </button>
                  <span className="pdp-qty-number">{quantity}</span>
                  <button
                    type="button"
                    className="pdp-qty-btn"
                    onClick={() => setQuantity(q => q + 1)}
                    aria-label="Aumentar cantidad"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Main CTA Button: Navy Blue / Dark Full Width with Price */}
              <div className="pdp-cta-group">
                <button
                  type="button"
                  className="pdp-btn-primary"
                  disabled={!product.inStock}
                >
                  {product.inStock 
                    ? `Añadir al carrito | ${totalPriceFormatted}` 
                    : 'Agotado'}
                </button>
                <button
                  type="button"
                  className={`pdp-btn-secondary ${saved ? 'saved' : ''}`}
                  onClick={() => setSaved(!saved)}
                  aria-label="Guardar en favoritos"
                >
                  <Heart size={16} strokeWidth={1.5} className={saved ? 'heart-filled' : ''} />
                  <span>{saved ? 'Guardado en favoritos' : 'Guardar en favoritos'}</span>
                </button>
              </div>

              {/* Editorial Description Text (matching reference) */}
              <div className="pdp-description-copy">
                <p>
                  Descubre el <strong>{product.title}</strong>, una versión exclusiva del smartwatch más resistente y avanzado de la línea. <strong>(Incluye correa intercambiable)</strong>
                </p>
                <p>
                  Con la misma potencia y tecnología de vanguardia — certificación de grado militar, GPS de doble banda, resistencia al agua 5ATM y pantalla AMOLED ultra-brillante de 1.48" — esta edición especial incluye una correa adicional intercambiable, para que combines tu estilo con cualquier ocasión.
                </p>
                <p>
                  Mantente conectado con llamadas por Bluetooth, análisis avanzado del sueño con Sleep Score, y el soporte inteligente de asistencia continua, diseñado para optimizar tu rendimiento, recuperación y bienestar.
                </p>
                <p>
                  Ya sea en la ciudad, el gimnasio o en plena naturaleza, el {product.title} es tu aliado definitivo en rendimiento, estilo y durabilidad.
                </p>
              </div>

            </div>
          </div>

          {/* ── FULL WIDTH BOTTOM SECTION: Left to Right across the entire modal ── */}
          <div className="pdp-full-divider" />

          {/* Trust Badges Strip (3 Columns Left to Right) */}
          <div className="pdp-trust-grid" aria-label="Información de compra y servicios">
            <div className="pdp-trust-card">
              <div className="pdp-trust-icon-box">
                <Package size={20} strokeWidth={1.5} />
              </div>
              <div className="pdp-trust-content">
                <h4 className="pdp-trust-title">Envío prioritario</h4>
                <p className="pdp-trust-desc">Entrega estimada en 3–5 días hábiles a todo el país</p>
              </div>
            </div>

            <div className="pdp-trust-card">
              <div className="pdp-trust-icon-box">
                <ShieldCheck size={20} strokeWidth={1.5} />
              </div>
              <div className="pdp-trust-content">
                <h4 className="pdp-trust-title">Garantía oficial</h4>
                <p className="pdp-trust-desc">1 año de garantía oficial del fabricante</p>
              </div>
            </div>

            <div className="pdp-trust-card">
              <div className="pdp-trust-icon-box">
                <RotateCcw size={20} strokeWidth={1.5} />
              </div>
              <div className="pdp-trust-content">
                <h4 className="pdp-trust-title">Cambios y Devoluciones</h4>
                <p className="pdp-trust-desc">30 días continuos para cambios sin costo adicional</p>
              </div>
            </div>
          </div>

          <div className="pdp-full-divider" />

          {/* ── ACCORDIONS ROW: Left to Right (Features on Left, Specs on Right) ── */}
          <div className="pdp-accordions-row">
            {/* Left Column: Características destacadas */}
            <div className="pdp-accordion-card">
              <button
                type="button"
                className="pdp-accordion-trigger"
                onClick={() => setIsFeaturesOpen(prev => !prev)}
                aria-expanded={isFeaturesOpen}
              >
                <div className="pdp-accordion-title-box">
                  <Sparkles size={18} strokeWidth={1.75} className="pdp-accordion-icon" />
                  <span>Características destacadas</span>
                </div>
                <ChevronDown 
                  size={20} 
                  strokeWidth={2} 
                  className={`pdp-accordion-chevron ${isFeaturesOpen ? 'open' : ''}`} 
                />
              </button>

              {isFeaturesOpen && (
                <div className="pdp-accordion-content">
                  <ul className="pdp-feature-list">
                    {features.map((feature, idx) => (
                      <li key={idx} className="pdp-feature-item">
                        <span className="pdp-feature-bullet" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Right Column: Especificaciones técnicas */}
            <div className="pdp-accordion-card">
              <button
                type="button"
                className="pdp-accordion-trigger"
                onClick={() => setIsSpecsOpen(prev => !prev)}
                aria-expanded={isSpecsOpen}
              >
                <div className="pdp-accordion-title-box">
                  <SlidersHorizontal size={18} strokeWidth={1.75} className="pdp-accordion-icon" />
                  <span>Especificaciones técnicas</span>
                </div>
                <ChevronDown 
                  size={20} 
                  strokeWidth={2} 
                  className={`pdp-accordion-chevron ${isSpecsOpen ? 'open' : ''}`} 
                />
              </button>

              {isSpecsOpen && (
                <div className="pdp-accordion-content">
                  <div className="pdp-specs-table">
                    {specs.map((item, idx) => (
                      <div key={idx} className="pdp-spec-row">
                        <span className="pdp-spec-label">{item.label}</span>
                        <span className="pdp-spec-value">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

      </div>
    </main>
  );
}
