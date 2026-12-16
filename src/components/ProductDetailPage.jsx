import React, { useState, useEffect, useMemo } from 'react';
import { 
  ArrowLeft,
  Plus,
  Minus,
  ShoppingCart
} from 'lucide-react';
import ProductCard from './ProductCard';
import { availabilityOf } from '../lib/availability';
import { addToCart } from '../lib/cart';
import { useCatalog } from '../lib/catalog';
import { whatsappUrl } from '../lib/contact';
import { Link, catalogPath, goBack, productPath } from '../lib/router';
import { applyMeta, formatUsd, productMeta } from '../lib/seo';

function WhatsAppIcon({ size = 19 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.078c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.016-1.313-4.984-4.359-5.141-4.563-.141-.203-1.219-1.625-1.219-3.094 0-1.469.766-2.188 1.047-2.484.266-.297.594-.375.797-.375.203 0 .391.016.563.016.188 0 .438-.063.688.531.25.609.859 2.094.938 2.25.078.156.125.328.031.531-.094.203-.156.328-.297.5-.156.172-.313.391-.453.516-.156.156-.313.313-.141.625.188.297.813 1.344 1.75 2.172 1.203 1.078 2.219 1.406 2.531 1.563.313.156.484.125.672-.078.188-.203.781-.906.984-1.219.203-.313.406-.266.688-.156.281.094 1.781.844 2.094 1 .313.156.516.234.594.359.078.125.078.734-.172 1.438z" />
    </svg>
  );
}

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

function whatsappOrderUrl({ product, available, color, sku, quantity }) {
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
  return whatsappUrl(lines.join('\n'));
}

const STYLE_KEYWORDS = [
  'acero',
  'resina',
  'cuero',
  'silicona',
  'dorado',
  'plateado',
  'digital',
  'analogico',
  'cronografo',
  'solar',
  'bluetooth',
];

const normalizeForMatch = (text) =>
  (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function extractModelCodes(product) {
  const text = `${product.title || ''} ${product.variants?.[0]?.sku || ''}`.toUpperCase();
  const match = text.match(/\b([A-Z]{2,4})[- ]?([A-Z]?\d{2,4})/);
  if (!match) return { prefix: null, family: null };
  return { prefix: match[1], family: `${match[1]}-${match[2]}` };
}

function similarityScore(base, candidate) {
  let score = 0;
  if (candidate.inStock) score += 15;
  if (candidate.categorySlug === base.categorySlug) score += 20;
  if (base.gender && candidate.gender === base.gender) score += 8;

  const baseModel = extractModelCodes(base);
  const candModel = extractModelCodes(candidate);
  if (baseModel.family && candModel.family === baseModel.family) score += 50;
  else if (baseModel.prefix && candModel.prefix === baseModel.prefix) score += 25;

  const baseText = normalizeForMatch(`${base.title} ${base.description}`);
  const candText = normalizeForMatch(`${candidate.title} ${candidate.description}`);
  for (const kw of STYLE_KEYWORDS) {
    if (baseText.includes(kw) && candText.includes(kw)) score += 10;
  }

  if (base.price > 0 && candidate.price > 0) {
    const ratioDiff = Math.abs(candidate.price - base.price) / Math.max(base.price, candidate.price);
    score += Math.round((1 - ratioDiff) * 12);
  }

  return score;
}

export default function ProductDetailPage({ product }) {
  const catalog = useCatalog();
  const [selectedColor, setSelectedColor] = useState(() => colorFromLocation(product));
  const [quantity, setQuantity] = useState(1);

  const relatedProducts = useMemo(() => {
    if (catalog.status !== 'ready') return [];
    const brandProducts = (catalog.data.brands[product.brand]?.products || []).filter(
      (item) => item.id !== product.id,
    );
    return [...brandProducts]
      .map((item) => ({ item, score: similarityScore(product, item) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((entry) => entry.item);
  }, [catalog, product]);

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
  const orderUrl = whatsappOrderUrl({ product, available, color: selectedColor, sku: currentVariant?.sku, quantity });
  const orderLabel = available ? 'Pedir por WhatsApp' : 'Consultar disponibilidad';

  return (
    <main className="pdp-page-wrapper">
      <div className="pdp-page-container">

        {/* ── Top Navigation: Back + Breadcrumbs ── */}
        <div className="pdp-top-nav">
          <button
            type="button"
            className="pdp-back-btn"
            onClick={() => goBack(catalogPath(product.brand, product.categorySlug))}
            aria-label="Volver al catálogo"
          >
            <ArrowLeft size={15} strokeWidth={2} />
            <span>Volver</span>
          </button>

          <nav className="catalog-breadcrumbs" aria-label="Miga de pan">
            <Link to="/" className="catalog-crumb-link">
              Inicio
            </Link>
            <span className="catalog-crumb-divider">/</span>
            <Link to={catalogPath(product.brand)} className="catalog-crumb-link">
              {product.brandName}
            </Link>
            {product.category && (
              <>
                <span className="catalog-crumb-divider">/</span>
                <Link to={catalogPath(product.brand, product.categorySlug)} className="catalog-crumb-link">
                  {product.category}
                </Link>
              </>
            )}
            <span className="catalog-crumb-divider">/</span>
            <span className="catalog-crumb-current">{product.title}</span>
          </nav>
        </div>

        {/* ── PRODUCT CONTENT (Flat on white canvas) ── */}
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

              {/* Primary Add to Cart + Optional WhatsApp assistance */}
              <div className="pdp-cta-group">
                {available ? (
                  <>
                    <button
                      type="button"
                      className="pdp-btn-primary"
                      onClick={() => addToCart(product, selectedColor, quantity)}
                    >
                      <ShoppingCart size={18} strokeWidth={2.2} aria-hidden="true" />
                      <span>Agregar al carrito</span>
                    </button>
                    <a
                      className="pdp-btn-secondary"
                      href={orderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <WhatsAppIcon size={17} />
                      <span>Pedir con asesor por WhatsApp</span>
                    </a>
                  </>
                ) : (
                  <>
                    <a
                      className="pdp-btn-primary"
                      href={orderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <WhatsAppIcon size={19} />
                      <span>{orderLabel}</span>
                    </a>
                    <p className="pdp-cta-note">
                      Te atendemos por WhatsApp para avisarte apenas vuelva a estar disponible.
                    </p>
                  </>
                )}
              </div>

              {/* Editorial Description Text (paragraphs separated by a blank line) */}
              {descriptionParagraphs.length > 0 && (
                <div className="pdp-description-copy">
                  {descriptionParagraphs.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>
              )}

              {/* Minimal Editorial Accordions (Hairline dividers, no boxes) */}
              {(features.length > 0 || specs.length > 0) && (
                <div className="pdp-accordions">
                  {features.length > 0 && (
                    <div className="pdp-accordion-item">
                      <button
                        type="button"
                        className="pdp-accordion-trigger"
                        onClick={() => setIsFeaturesOpen((prev) => !prev)}
                        aria-expanded={isFeaturesOpen}
                      >
                        <span className="pdp-accordion-title">Características</span>
                        {isFeaturesOpen ? (
                          <Minus size={16} strokeWidth={1.75} className="pdp-accordion-chevron" aria-hidden="true" />
                        ) : (
                          <Plus size={16} strokeWidth={1.75} className="pdp-accordion-chevron" aria-hidden="true" />
                        )}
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

                  {specs.length > 0 && (
                    <div className="pdp-accordion-item">
                      <button
                        type="button"
                        className="pdp-accordion-trigger"
                        onClick={() => setIsSpecsOpen((prev) => !prev)}
                        aria-expanded={isSpecsOpen}
                      >
                        <span className="pdp-accordion-title">Especificaciones</span>
                        {isSpecsOpen ? (
                          <Minus size={16} strokeWidth={1.75} className="pdp-accordion-chevron" aria-hidden="true" />
                        ) : (
                          <Plus size={16} strokeWidth={1.75} className="pdp-accordion-chevron" aria-hidden="true" />
                        )}
                      </button>

                      {isSpecsOpen && (
                        <div className="pdp-accordion-content">
                          <SpecsBlock specs={specs} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        </section>

        {relatedProducts.length > 0 && (
          <section className="pdp-related-section" aria-labelledby="pdp-related-title">
            <div className="pdp-related-header">
              <h2 id="pdp-related-title" className="pdp-related-title">
                También te podría interesar
              </h2>
              <Link to={catalogPath(product.brand, product.categorySlug)} className="pdp-related-link">
                Ver todo {product.brandName}
              </Link>
            </div>
            <div className="pdp-related-grid">
              {relatedProducts.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}

      </div>
    </main>
  );
}
