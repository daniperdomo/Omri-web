import { normalizeText } from './catalog';

export const GENDER_LABELS = {
  hombre: 'Caballero',
  mujer: 'Dama',
  unisex: 'Unisex',
};

export const GENDER_ORDER = ['hombre', 'mujer', 'unisex'];

export const STRAP_OPTIONS = [
  { id: 'acero', label: 'Acero inoxidable' },
  { id: 'resina', label: 'Resina' },
  { id: 'cuero', label: 'Cuero' },
  { id: 'nailon', label: 'Tela / Nailon' },
];

export const WATER_OPTIONS = [
  { id: '200m', label: '200m (20 BAR)' },
  { id: '100m', label: '100m (10 BAR)' },
  { id: '50m', label: '50m (5 BAR)' },
  { id: 'diario', label: 'Uso diario / salpicaduras' },
];

const CATEGORY_LABEL_BY_SLUG = {
  'relojes-g-shock': 'G-SHOCK',
  'relojes-edifice': 'EDIFICE',
  'caballeros-modelos-mtp-mrw-aeq': 'Caballeros',
  'damas-modelos-ltp-lq-lw': 'Damas',
  'unisex-digitales-series-a-ae-b-f-mq-w': 'Digitales',
  'otros-hogar-despertadores-y-pared': 'Hogar',
};

const BRAND_CATEGORY_PRIORITY = {
  casio: [
    'relojes-g-shock',
    'relojes-edifice',
    'caballeros-modelos-mtp-mrw-aeq',
    'damas-modelos-ltp-lq-lw',
    'unisex-digitales-series-a-ae-b-f-mq-w',
    'otros-hogar-despertadores-y-pared',
  ],
  cubitt: [
    'smartwatches',
    'audio',
    'termos',
    'bolsos-y-equipaje',
    'basculas',
    'accesorios-y-repuestos',
  ],
};

export function cleanCategoryName(name, slug = '') {
  const key = (slug || '').toLowerCase();
  if (CATEGORY_LABEL_BY_SLUG[key]) return CATEGORY_LABEL_BY_SLUG[key];
  if (!name) return '';
  return name
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/^Relojes\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sortBrandCategories(brandSlug, categories) {
  const priority = BRAND_CATEGORY_PRIORITY[(brandSlug || '').toLowerCase()];
  if (!priority) return categories;
  const rank = (slug) => {
    const idx = priority.indexOf((slug || '').toLowerCase());
    return idx === -1 ? priority.length : idx;
  };
  return [...categories].sort((a, b) => rank(a.slug) - rank(b.slug));
}

// Normalizes both { label, value } and { label: "Key: Value", value: null } formats.
function flattenSpecs(specifications = []) {
  const entries = [];
  for (const item of specifications) {
    if (!item || !item.label) continue;
    if (item.value != null && String(item.value).trim() !== '') {
      entries.push({
        key: normalizeText(item.label).trim(),
        label: String(item.label).trim(),
        value: String(item.value).trim(),
      });
    } else if (String(item.label).includes(':')) {
      const idx = String(item.label).indexOf(':');
      const k = String(item.label).slice(0, idx).trim();
      const v = String(item.label).slice(idx + 1).trim();
      if (k && v) {
        entries.push({ key: normalizeText(k), label: k, value: v });
      }
    }
  }
  return entries;
}

function findSpec(entries, keywords) {
  for (const kw of keywords) {
    const found = entries.find((e) => e.key === kw || e.key.includes(kw));
    if (found) return found.value;
  }
  return null;
}

function detectStrap(strapRaw, fallbackText) {
  const text = normalizeText(strapRaw || fallbackText || '');
  if (!text) return null;
  if (text.includes('acero') || text.includes('milanesa')) {
    return {
      id: 'acero',
      short: text.includes('dorad') ? 'Acero dorado' : 'Acero',
    };
  }
  if (text.includes('cuero')) return { id: 'cuero', short: 'Cuero' };
  if (text.includes('nailon') || text.includes('cordura') || text.includes('tela')) {
    return { id: 'nailon', short: 'Nailon' };
  }
  if (text.includes('resina') || text.includes('uretano')) {
    return { id: 'resina', short: 'Resina' };
  }
  return null;
}

function detectWaterResistance(waterRaw) {
  const text = normalizeText(waterRaw || '');
  if (!text) return null;
  if (text.includes('200') || text.includes('20 bar') || text.includes('20atm')) {
    return { id: '200m', short: '200m' };
  }
  if (text.includes('100') || text.includes('10 bar') || text.includes('10atm')) {
    return { id: '100m', short: '100m' };
  }
  if (text.includes('50') || text.includes('5 bar') || text.includes('5atm')) {
    return { id: '50m', short: '50m' };
  }
  if (text.includes('3atm') || text.includes('30 m')) {
    return { id: 'diario', short: '3ATM' };
  }
  if (text.includes('ip68')) return { id: 'diario', short: 'IP68' };
  if (text.includes('ipx7')) return { id: 'diario', short: 'IPX7' };
  if (text.includes('ipx6')) return { id: 'diario', short: 'IPX6' };
  if (text.includes('ipx5')) return { id: 'diario', short: 'IPX5' };
  if (text.includes('salpicaduras') || text.includes('uso diario') || text.includes('resistente al agua')) {
    return { id: 'diario', short: 'Uso diario' };
  }
  return null;
}

function extractWatchBattery(batteryRaw) {
  const text = normalizeText(batteryRaw || '');
  const match = text.match(/(\d+)\s*anos?/);
  if (!match) return null;
  const years = Number(match[1]);
  if (years >= 5) return `Bat. ${years} años`;
  return null;
}

const metaCache = new WeakMap();

export function getProductCardMeta(product) {
  if (!product) return { strap: null, water: null, highlights: [], sku: null };
  const cached = metaCache.get(product);
  if (cached) return cached;

  const entries = flattenSpecs(product.specifications);
  const featuresText = normalizeText((product.features || []).join(' '));
  const titleText = normalizeText(`${product.title || ''} ${product.description || ''}`);
  const brand = (product.brand || '').toLowerCase();
  const catSlug = (product.categorySlug || '').toLowerCase();

  const strapRaw = findSpec(entries, ['correa', 'material de la correa', 'brazalete']);
  const waterRaw = findSpec(entries, ['resistencia al agua', 'impermeab']);
  const batteryRaw = findSpec(entries, ['bateria', 'duracion de bateria', 'duracion de reproduccion', 'autonomia total', 'autonomia']);

  const strap = brand === 'casio' ? detectStrap(strapRaw, titleText) : null;
  const water = detectWaterResistance(waterRaw);
  const highlights = [];

  if (brand === 'casio') {
    const isCarbon = featuresText.includes('carbon core guard');
    if (isCarbon) {
      highlights.push('Carbon Core');
    } else if (strap) {
      highlights.push(strap.short);
    }

    if (water && ['200m', '100m', '50m'].includes(water.id)) {
      highlights.push(water.short);
    } else {
      const longBattery = extractWatchBattery(batteryRaw);
      if (longBattery) {
        highlights.push(longBattery);
      } else if (featuresText.includes('cronografo') || featuresText.includes('cronometro')) {
        highlights.push('Cronógrafo');
      } else if (water?.id === 'diario') {
        highlights.push('Uso diario');
      }
    }
  } else if (brand === 'cubitt') {
    if (catSlug === 'smartwatches') {
      const screenRaw = normalizeText(findSpec(entries, ['pantalla']) || featuresText);
      if (screenRaw.includes('amoled')) highlights.push('AMOLED');
      else if (screenRaw.includes('ips')) highlights.push('Pantalla IPS');
      else if (screenRaw.includes('tft')) highlights.push('Pantalla TFT');

      const gpsRaw = normalizeText(findSpec(entries, ['posicionamiento']) || '');
      if (gpsRaw.includes('gps integrado') && !gpsRaw.includes('no integrado')) {
        highlights.push('GPS integrado');
      } else if (water && ['50m', 'diario'].includes(water.id) && water.short !== 'Uso diario') {
        highlights.push(water.short);
      } else if (batteryRaw) {
        const daysMatch = normalizeText(batteryRaw).match(/(\d+)\s*dias?/);
        if (daysMatch) highlights.push(`${daysMatch[1]} días bat.`);
      }
    } else if (catSlug === 'audio') {
      const ancRaw = findSpec(entries, ['cancelacion', 'nivel de anc']);
      const soundRaw = findSpec(entries, ['potencia', 'sonido']) || titleText;
      const wattMatch = String(soundRaw).match(/(\d+)\s*w\b/i);
      if (ancRaw || featuresText.includes('cancelacion de ruido') || titleText.includes('anc')) {
        highlights.push('ANC');
      } else if (wattMatch) {
        highlights.push(`${wattMatch[1]}W`);
      } else if (titleText.includes('open-ear')) {
        highlights.push('Open-Ear');
      }

      if (water && /^IPX\d/i.test(water.short)) {
        highlights.push(water.short);
      } else {
        const hrsMatch = normalizeText(
          `${batteryRaw || ''} ${(product.specifications || []).map((s) => s.label).join(' ')}`,
        ).match(/(\d+)\s*(?:h\b|horas?)/);
        if (hrsMatch && Number(hrsMatch[1]) >= 4) {
          highlights.push(`Hasta ${hrsMatch[1]}h`);
        }
      }
    } else if (catSlug === 'termos') {
      const capRaw = findSpec(entries, ['capacidad']) || titleText;
      const ozMatch = String(capRaw).match(/(\d+)\s*oz/i);
      if (ozMatch) highlights.push(`${ozMatch[1]} oz`);
      const matRaw = normalizeText(findSpec(entries, ['material interno', 'aislamiento']) || featuresText);
      if (matRaw.includes('ceramico')) highlights.push('Interior cerámico');
      else if (matRaw.includes('doble pared')) highlights.push('Doble pared');
    } else if (catSlug === 'bolsos-y-equipaje') {
      if (featuresText.includes('repelente') || featuresText.includes('resistente al agua') || featuresText.includes('impermeable')) {
        highlights.push('Resistente al agua');
      }
      if (featuresText.includes('laptop')) highlights.push('Porta laptop');
      else if (featuresText.includes('calzado')) highlights.push('Zapatero lateral');
    } else if (catSlug === 'basculas') {
      highlights.push('App iOS / Android');
      if (titleText.includes('corporal')) highlights.push('13 métricas');
      else if (titleText.includes('cocina')) highlights.push('Precisión 1 g');
    } else {
      const widthRaw = findSpec(entries, ['ancho']);
      if (widthRaw && widthRaw.includes('22 mm')) highlights.push('22 mm Quick Release');
      else if (featuresText.includes('magnetica')) highlights.push('Carga magnética');
      else if (featuresText.includes('secado rapido')) highlights.push('Secado rápido');
      else if (featuresText.includes('impermeab')) highlights.push('Impermeable');
    }
  } else {
    const wattMatch = String(product.title || '').match(/(\d+\s*w)\b/i);
    if (wattMatch) highlights.push(wattMatch[1].toUpperCase().replace(/\s+/, ''));
    if (titleText.includes('usb-c') || titleText.includes('tipo c')) highlights.push('USB-C');
    else if (titleText.includes('difusor')) highlights.push('Aroma hogar');
    const lenMatch = String(product.title || '').match(/(\d+[,.]?\d*\s*m)\b/i);
    if (lenMatch && highlights.length < 2) highlights.push(lenMatch[1].replace(/\s+/, ''));
  }

  const result = {
    strap,
    water,
    highlights: highlights.slice(0, 2),
    sku: product.variants?.[0]?.sku || null,
  };
  metaCache.set(product, result);
  return result;
}

const CASIO_SUBBRAND_BY_SLUG = {
  'relojes-g-shock': 'G-SHOCK',
  'relojes-edifice': 'EDIFICE',
  'otros-hogar-despertadores-y-pared': 'CASIO HOGAR',
};

// Uniform 2-line boutique card presentation:
// - Casio: Line 1 = sub-brand (G-SHOCK / EDIFICE / CASIO), Line 2 = model code (EF-539D-1AVU)
// - Cubitt / Omri: Line 1 = category (SMARTWATCHES / AUDIO / ...), Line 2 = product name (+ color)
export function formatCardPresentation(product, pinnedColor = null) {
  const brand = (product.brand || '').toLowerCase();
  const catSlug = (product.categorySlug || '').toLowerCase();
  const activeVariant = pinnedColor || product.variants?.[0] || null;

  if (brand === 'casio') {
    const eyebrow = CASIO_SUBBRAND_BY_SLUG[catSlug] || 'CASIO';
    const rawSku = (activeVariant?.sku || '').trim();
    const titleCodeMatch = (product.title || '').match(/\b([A-Z]{1,4}-?[A-Z]?\d{2,4}[A-Z0-9-]*)\b/i);
    const displayTitle = rawSku || titleCodeMatch?.[1]?.toUpperCase() || product.title || '';
    return { eyebrow, displayTitle };
  }

  const eyebrow =
    cleanCategoryName(product.category, product.categorySlug) || product.brandName || '';
  const baseTitle = product.title || '';
  const displayTitle = pinnedColor?.name ? `${baseTitle} – ${pinnedColor.name}` : baseTitle;

  return { eyebrow, displayTitle };
}

export function formatUsdClean(price) {
  const num = Number(price);
  if (!Number.isFinite(num)) return '$0';
  return Number.isInteger(num) ? `$${num}` : `$${num.toFixed(2)}`;
}

export function formatVes(priceVes) {
  if (priceVes == null || !Number.isFinite(priceVes)) return null;
  return `Bs. ${priceVes.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatBcvRate(rate) {
  if (!rate || !Number.isFinite(rate)) return null;
  return `Bs. ${rate.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// Default editorial ordering:
// 1) In-stock products always come first (out-of-stock go to the end).
// 2) Manually featured products keep top priority.
// 3) On unfiltered brand views (e.g. /casio), interleave collections so hero lines
//    (G-SHOCK, EDIFICE, Caballeros, Damas, Digitales) shine on screen 1.
export function curateFeaturedCards(cards, { brandKey, hasCategoryFilter }) {
  const inStock = [];
  const soon = [];
  const outOfStock = [];

  for (const card of cards) {
    if (card.availabilityKey === 'disponible') inStock.push(card);
    else if (card.availabilityKey === 'proximamente') soon.push(card);
    else outOfStock.push(card);
  }

  const interleavePool = (pool) => {
    const manual = pool.filter((c) => c.product.isFeatured);
    const rest = pool.filter((c) => !c.product.isFeatured);

    if (hasCategoryFilter || rest.length <= 4) {
      return [...manual, ...rest];
    }

    const priority = BRAND_CATEGORY_PRIORITY[(brandKey || '').toLowerCase()] || [];
    const buckets = new Map();
    for (const card of rest) {
      const slug = (card.product.categorySlug || 'other').toLowerCase();
      if (!buckets.has(slug)) buckets.set(slug, []);
      buckets.get(slug).push(card);
    }

    const orderedSlugs = [...buckets.keys()].sort((a, b) => {
      const ra = priority.indexOf(a);
      const rb = priority.indexOf(b);
      const fa = ra === -1 ? priority.length : ra;
      const fb = rb === -1 ? priority.length : rb;
      return fa - fb;
    });

    // Exclude "hogar" (wall clocks) from the first spotlight wave on Casio
    const primarySlugs = orderedSlugs.filter((s) => !s.includes('hogar'));
    const tailSlugs = orderedSlugs.filter((s) => s.includes('hogar'));

    const mixed = [];
    let added = true;
    while (added) {
      added = false;
      for (const slug of primarySlugs) {
        const list = buckets.get(slug);
        if (list && list.length > 0) {
          mixed.push(list.shift());
          added = true;
        }
      }
    }
    for (const slug of tailSlugs) {
      const list = buckets.get(slug);
      if (list) mixed.push(...list);
    }

    return [...manual, ...mixed];
  };

  return [...interleavePool(inStock), ...soon, ...outOfStock];
}
