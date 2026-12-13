import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  MessageCircle, 
  Package, 
  ShieldCheck, 
  RotateCcw, 
  ChevronDown, 
  Sparkles, 
  SlidersHorizontal,
  ZoomIn
} from 'lucide-react';
import { availabilityOf } from '../lib/availability';
import { useSiteSettings } from '../lib/catalog';
import { catalogPath, goBack, productPath } from '../lib/router';
import { applyMeta, formatUsd, productMeta } from '../lib/seo';

// Formats price: "$207.00 USD" or formatted string
function formatPrice(product) {
  if (product.priceFormatted) return product.priceFormatted;
  return `$${product.price}.00 USD`;
}

function colorFromLocation(product) {
  const id = new URLSearchParams(window.location.search).get('color');
  return product.colors?.find((color) => color.id === id) || product.colors?.[0] || null;
}

function specGroups(specs) {
  const groups = [];
  let current = null;
  for (const item of specs) {
    const heading = item.value == null || item.value === '';
    if (heading) {
      current = { title: item.label, items: [] };
      groups.push(current);
    } else {
      if (!current) {
        current = { title: null, items: [] };
        groups.push(current);
      }
      current.items.push(item);
    }
  }
  return groups;
}

function SpecsBlock({ specs }) {
  const grouped = specs.some((item) => item.value == null || item.value === '');
  if (!grouped) {
    return (
      <div className="pdp-specs-table">
        {specs.map((item, idx) => (
          <div key={idx} className="pdp-spec-row">
            <span className="pdp-spec-label">{item.label}</span>
            <span className="pdp-spec-value">{item.value}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <ul className="pdp-spec-groups">
      {specGroups(specs).map((group, idx) => (
        <li key={idx} className="pdp-spec-group">
          {group.title && <span className="pdp-spec-group-title">{group.title}</span>}
          {group.items.length > 0 && (
            <ul>
              {group.items.map((item, itemIdx) => (
                <li key={itemIdx}>
                  <span className="pdp-spec-field">{item.label}:</span> {item.value}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

function whatsappOrderUrl(number, { product, available, color, sku, quantity }) {
  const lines = [
    available
      ? 'Hola, quiero pedir este producto:'
      : 'Hola, quiero saber cuándo estará disponible este producto:',
    `• Producto: ${product.title}`,
    color && `• Color: ${color.name}`,
    sku && `• SKU: ${sku}`,
    available && `• Cantidad: ${quantity}`,
    available &&
      (quantity > 1
        ? `• Precio: ${formatUsd(product.price)} c/u (total ${formatUsd(product.price * quantity)})`
        : `• Precio: ${formatUsd(product.price)}`),
    window.location.href,
  ].filter(Boolean);
  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export default function ProductDetailPage({ product }) {
  const [selectedColor, setSelectedColor] = useState(() => colorFromLocation(product));
  const [quantity, setQuantity] = useState(1);
  const settings = useSiteSettings();
  const whatsappNumber = (settings.data?.whatsapp_number || '').replace(/\D/g, '');

  useEffect(() => {
    applyMeta(
      productMeta({
        title: product.title,
        brandName: product.brandName,
        price: product.price,
        description: product.description,
        image: product.image,
      }),
    );
  }, [product]);

  // Accordion collapsibles state
  const [isFeaturesOpen, setIsFeaturesOpen] = useState(false);
  const [isSpecsOpen, setIsSpecsOpen] = useState(false);

  // The gallery shows the images of the selected color (or the only variant)
  const currentVariant = selectedColor || product.variants?.[0] || null;
  const thumbnails = (currentVariant?.images || []).map((img, idx) => ({
    id: img.id,
    image: img.url,
    label: img.label || `Imagen ${idx + 1}`,
    isPrimary: img.isPrimary,
  }));
  const [selectedThumbId, setSelectedThumbId] = useState(null);
  const activeThumb =
    thumbnails.find((t) => t.id === selectedThumbId) ||
    thumbnails.find((t) => t.isPrimary) ||
    thumbnails[0];
  const mainImage = activeThumb?.image || product.image;

  useEffect(() => {
    setSelectedThumbId(null);
    setSelectedColor(colorFromLocation(product));
    setQuantity(1);
  }, [product]);

  const handleColorSelect = (color) => {
    setSelectedColor(color);
    setSelectedThumbId(null);
    const url = productPath(product, color);
    if (url !== window.location.pathname + window.location.search) {
      window.history.replaceState(window.history.state, '', url);
    }
  };

  const handleThumbnailClick = (thumb) => {
    setSelectedThumbId(thumb.id);
  };

  const features = product.features || [];
  const specs = product.specifications || [];
  const descriptionParagraphs = (product.description || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const status = availabilityOf(product, currentVariant);
  const available = status.key === 'disponible';
  const totalPriceFormatted = `$${(product.price * quantity).toFixed(2)}`;
  const orderUrl = whatsappNumber
    ? whatsappOrderUrl(whatsappNumber, { product, available, color: selectedColor, sku: currentVariant?.sku, quantity })
    : null;
  const orderLabel = available ? `Pedir por WhatsApp | ${totalPriceFormatted}` : 'Consultar disponibilidad';

  return (
    <main className="pdp-page-wrapper">
      <div className="pdp-page-container">

        {/* ── Back to Catalog Action ── */}
        <button 
          type="button" 
          className="pdp-back-btn" 
          onClick={() => goBack(catalogPath(product.brand, product.categorySlug))} 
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
                    const isActive = activeThumb?.id === thumb.id;
                    return (
                      <button
                        key={thumb.id}
                        type="button"
                        className={`pdp-thumb-btn ${isActive ? 'active' : ''}`}
                        onClick={() => handleThumbnailClick(thumb)}
                        aria-label={thumb.label}
                        title={thumb.label}
                      >
                        <img src={thumb.image} alt={thumb.label} className="pdp-thumb-img" loading="lazy" decoding="async" />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Main image surface */}
              <div className="pdp-main-image-surface">
                {mainImage && (
                  <img
                    src={mainImage}
                    alt={`${product.title}${selectedColor ? ` - ${selectedColor.name}` : ''}`}
                    className="pdp-main-img"
                    fetchPriority="high"
                    decoding="async"
                  />
                )}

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
                {product.priceVes != null && (
                  <p className="pdp-secondary-currency">Bs. {product.priceVes.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                )}
              </div>

              {/* SKU */}
              {currentVariant?.sku && <p className="pdp-sku">SKU: {currentVariant.sku}</p>}

              {/* Color Selector (if available) */}
              {product.colors && product.colors.length > 0 && (
                <div className="pdp-color-section">
                  <p className="pdp-section-label">
                    Color: <span className="pdp-color-name">{selectedColor?.name}</span>
                  </p>
                  <div className="pdp-color-swatches">
                    {product.colors.map((color) => {
                      const colorStatus = availabilityOf(product, color);
                      const unavailable = colorStatus.key !== 'disponible';
                      const label = unavailable ? `${color.name} · ${colorStatus.label}` : color.name;
                      return (
                        <button
                          key={color.id}
                          type="button"
                          className={`pdp-swatch-circle ${selectedColor?.id === color.id ? 'active' : ''} ${unavailable ? 'is-unavailable' : ''}`}
                          style={{ backgroundColor: color.hex }}
                          onClick={() => handleColorSelect(color)}
                          aria-label={label}
                          title={label}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              <p className={`pdp-stock-status is-${status.tone}`}>
                <span className="pdp-stock-dot" aria-hidden="true" />
                {status.detail}
              </p>

              {/* Quantity Selector */}
              {available && (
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
              )}

              {/* Orders are closed through WhatsApp until the online store exists */}
              <div className="pdp-cta-group">
                {orderUrl ? (
                  <a className="pdp-btn-primary" href={orderUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle size={18} strokeWidth={2} />
                    <span>{orderLabel}</span>
                  </a>
                ) : (
                  <button type="button" className="pdp-btn-primary" disabled>
                    <MessageCircle size={18} strokeWidth={2} />
                    <span>{settings.status === 'loading' ? 'Cargando…' : orderLabel}</span>
                  </button>
                )}
                <p className="pdp-cta-note">
                  Te atendemos por WhatsApp para confirmar disponibilidad, forma de pago y envío.
                </p>
              </div>

              {/* Editorial Description Text (paragraphs separated by a blank line) */}
              {descriptionParagraphs.length > 0 && (
                <div className="pdp-description-copy">
                  {descriptionParagraphs.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>
              )}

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

          {(features.length > 0 || specs.length > 0) && (
          <>
          <div className="pdp-full-divider" />

          {/* ── ACCORDIONS ROW: Left to Right (Features on Left, Specs on Right) ── */}
          <div className="pdp-accordions-row">
            {/* Left Column: Características destacadas */}
            {features.length > 0 && (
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
            )}

            {/* Right Column: Especificaciones técnicas */}
            {specs.length > 0 && (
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
                  <SpecsBlock specs={specs} />
                </div>
              )}
            </div>
            )}
          </div>
          </>
          )}
        </section>

      </div>
    </main>
  );
}
