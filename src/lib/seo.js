// Usado por la web (pestaña del navegador) y por scripts/prerender.mjs (vista
// previa en WhatsApp, Instagram y buscadores). No debe depender de React.

export const DEFAULT_TITLE = 'Omri - Tienda Oficial';
export const DEFAULT_DESCRIPTION =
  'Tienda oficial de Omri en Venezuela: relojes Casio, smartwatches Cubitt y accesorios Omri. Precios en dólares y bolívares.';
export const DEFAULT_IMAGE = '/isotipo-negro-omri.png';

const truncate = (text, max) => {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
};

export const formatUsd = (price) => `$${Number(price).toFixed(2)} USD`;

export function sitemapMeta() {
  return {
    title: 'Mapa del sitio | Omri',
    description: 'Marcas, categorías y productos de la tienda oficial de Omri.',
    image: DEFAULT_IMAGE,
  };
}

export const INFO_PAGES_META = {
  nosotros: {
    title: 'Nosotros | Omri',
    description:
      'Conoce a Omri en Venezuela: distribuidores autorizados de Casio y Cubitt, accesorios propios y envíos a todo el país.',
    image: DEFAULT_IMAGE,
  },
  garantia: {
    title: 'Garantía y Devoluciones | Omri',
    description:
      'Política de garantía de 1 año por defectos de fábrica con factura para Casio y Cubitt, cambios y devoluciones en Omri.',
    image: DEFAULT_IMAGE,
  },
  terminos: {
    title: 'Términos de uso | Omri',
    description:
      'Términos y condiciones de compra en Omri: precios en USD y bolívares a tasa BCV, Pago Móvil BDV y envíos ZOOM.',
    image: DEFAULT_IMAGE,
  },
  privacidad: {
    title: 'Política de privacidad | Omri',
    description:
      'Cómo protegemos y utilizamos tus datos personales al comprar en la tienda oficial de Omri en Venezuela.',
    image: DEFAULT_IMAGE,
  },
};

export function infoPageMeta(page) {
  return INFO_PAGES_META[page] || homeMeta();
}

export function homeMeta() {
  return { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, image: DEFAULT_IMAGE };
}

export function catalogMeta({ brandName, categoryName, description, image }) {
  const heading = categoryName ? `${categoryName} · ${brandName}` : brandName;
  return {
    title: `${heading} | Omri`,
    description: truncate(description, 160) || `Catálogo ${heading} en la tienda oficial de Omri.`,
    image: image || DEFAULT_IMAGE,
  };
}

export function productMeta({ title, brandName, price, description, image }) {
  const summary = truncate(description, 120);
  return {
    title: `${title} | ${brandName} | Omri`,
    description: summary ? `${formatUsd(price)} · ${summary}` : `${formatUsd(price)} · ${brandName} en la tienda oficial de Omri.`,
    image: image || DEFAULT_IMAGE,
    type: 'product',
  };
}

const absoluteUrl = (value, siteUrl) => {
  if (!value || /^https?:\/\//.test(value) || !siteUrl) return value;
  return `${siteUrl.replace(/\/$/, '')}${value.startsWith('/') ? '' : '/'}${value}`;
};

const escapeHtml = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function metaTags(meta, { siteUrl, path }) {
  const image = absoluteUrl(meta.image, siteUrl);
  const url = siteUrl && path != null ? absoluteUrl(path, siteUrl) : null;
  return [
    ['name', 'description', meta.description],
    ['property', 'og:type', meta.type || 'website'],
    ['property', 'og:site_name', 'Omri'],
    ['property', 'og:title', meta.title],
    ['property', 'og:description', meta.description],
    ['property', 'og:image', image],
    ['property', 'og:url', url],
    ['name', 'twitter:card', 'summary_large_image'],
  ].filter(([, , content]) => content);
}

export function renderHeadTags(meta, options = {}) {
  const canonicalUrl = options.siteUrl && options.path != null ? absoluteUrl(options.path, options.siteUrl) : null;
  const tags = metaTags(meta, options).map(
    ([attr, key, content]) => `<meta ${attr}="${key}" content="${escapeHtml(content)}" />`,
  );
  if (canonicalUrl) tags.unshift(`<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`);
  return [`<title>${escapeHtml(meta.title)}</title>`, ...tags].join('\n    ');
}

export function applyMeta(meta) {
  document.title = meta.title;
  const options = { siteUrl: window.location.origin, path: window.location.pathname };
  const canonicalUrl = absoluteUrl(options.path, options.siteUrl);
  if (canonicalUrl) {
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', canonicalUrl);
  }
  for (const [attr, key, content] of metaTags(meta, options)) {
    let element = document.head.querySelector(`meta[${attr}="${key}"]`);
    if (!element) {
      element = document.createElement('meta');
      element.setAttribute(attr, key);
      document.head.appendChild(element);
    }
    element.setAttribute('content', content);
  }
}
