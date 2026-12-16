import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Sin sesión: la web consulta siempre como visitante. Si en este navegador hay
// una sesión del panel abierta, con ella se verían también productos inactivos.
const client =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      })
    : null;

const productSelect = (variantColumns) => `
  id, category_id, slug, title, subtitle, description, price_usd, gender, availability,
  badge_label, badge_type, features, specifications, is_featured, sort_order, published_at,
  product_variants ( ${variantColumns},
    product_images ( id, url, alt, label, sort_order, is_primary ) )
`;
const VARIANT_COLUMNS = 'id, sku, name, hex, sort_order, in_stock';
// Sin database/disponibilidad_variantes.sql la columna in_stock no existe.
const LEGACY_VARIANT_COLUMNS = 'id, sku, name, hex, sort_order';
const UNDEFINED_COLUMN = '42703';
// Marcas internas del POS que no deben mostrarse en la tienda pública.
const HIDDEN_BRAND_SLUGS = new Set(['genericos']);

function fetchProducts(variantColumns) {
  return client
    .from('products')
    .select(productSelect(variantColumns))
    .order('is_featured', { ascending: false })
    .order('sort_order')
    .order('title');
}

const bySortOrder = (a, b) => a.sort_order - b.sort_order;

function mapVariant(variant, title) {
  const images = [...variant.product_images].sort(bySortOrder).map((img) => ({
    id: img.id,
    url: img.url,
    alt: img.alt || title,
    label: img.label,
    isPrimary: img.is_primary,
  }));
  const cover = images.find((img) => img.isPrimary) || images[0];
  return {
    id: variant.id,
    sku: variant.sku,
    name: variant.name,
    hex: variant.hex,
    inStock: variant.in_stock ?? null,
    images,
    image: cover?.url ?? null,
  };
}

function mapProduct(product, category, rate) {
  const price = Number(product.price_usd);
  const variants = [...product.product_variants]
    .sort(bySortOrder)
    .map((v) => mapVariant(v, product.title));
  const colors = variants.filter((v) => v.name);
  return {
    id: product.id,
    slug: product.slug,
    brand: category.brand.slug,
    brandName: category.brand.name,
    category: category.name,
    categorySlug: category.slug,
    title: product.title,
    subTitle: product.subtitle,
    description: product.description,
    price,
    priceFormatted: `$${price.toFixed(2)} USD`,
    priceVes: rate ? price * rate : null,
    badge: product.badge_label,
    badgeType: product.badge_type,
    availability: product.availability,
    inStock: product.availability === 'disponible',
    gender: product.gender,
    isFeatured: product.is_featured,
    publishedAt: product.published_at,
    image: variants[0]?.image ?? null,
    variants,
    colors: colors.length > 0 ? colors : null,
    features: product.features || [],
    specifications: product.specifications || [],
  };
}

async function fetchBcvRate() {
  try {
    const res = await fetch('/api/bcv');
    if (!res.ok) return null;
    const data = await res.json();
    const rate = Number(data?.rate);
    return Number.isFinite(rate) && rate > 0 ? rate : null;
  } catch {
    return null;
  }
}

async function fetchCatalog() {
  if (!client) throw new Error('La conexión con la base de datos no está configurada.');

  const [brandsRes, categoriesRes, productsRes, rate] = await Promise.all([
    client.from('brands').select('id, slug, name, logo_url, tagline, description').order('sort_order').order('name'),
    client.from('categories').select('id, brand_id, slug, name').order('sort_order').order('name'),
    fetchProducts(VARIANT_COLUMNS).then((res) =>
      res.error?.code === UNDEFINED_COLUMN ? fetchProducts(LEGACY_VARIANT_COLUMNS) : res,
    ),
    fetchBcvRate(),
  ]);

  const failed = [brandsRes, categoriesRes, productsRes].find((res) => res.error);
  if (failed) throw failed.error;

  const brands = {};
  const brandById = {};
  for (const b of brandsRes.data) {
    if (HIDDEN_BRAND_SLUGS.has(String(b.slug || '').toLowerCase())) continue;
    const entry = {
      name: b.name,
      slug: b.slug,
      logo: b.logo_url,
      tagline: b.tagline,
      description: b.description,
      subcategories: ['Todos'],
      categories: [],
      products: [],
    };
    brands[b.slug] = entry;
    brandById[b.id] = entry;
  }

  const categoryById = {};
  for (const c of categoriesRes.data) {
    const brand = brandById[c.brand_id];
    if (!brand) continue;
    categoryById[c.id] = { name: c.name, slug: c.slug, brand };
    brand.subcategories.push(c.name);
    brand.categories.push({ name: c.name, slug: c.slug });
  }

  for (const p of productsRes.data) {
    const category = categoryById[p.category_id];
    if (category) category.brand.products.push(mapProduct(p, category, rate));
  }

  return { brands, rate };
}

export const allProducts = (data) => Object.values(data.brands).flatMap((brand) => brand.products);

export function findProductBySlug(data, slug) {
  const wanted = slug.toLowerCase();
  return allProducts(data).find((product) => product.slug.toLowerCase() === wanted) || null;
}

// Sin tildes ni mayúsculas, para comparar texto escrito por el usuario.
export const normalizeText = (text) =>
  (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export function searchProducts(data, query, limit) {
  const cleanQuery = normalizeText(query).trim();
  const terms = cleanQuery.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const matches = [];

  for (const product of allProducts(data)) {
    const normTitle = normalizeText(product.title);
    const normSubtitle = normalizeText(product.subTitle);
    const normBrand = normalizeText(product.brandName);
    const normCat = normalizeText(product.category);
    const skus = product.variants.map((v) => normalizeText(v.sku));
    const skusText = skus.join(' ');

    // Solo se busca por título, subtítulo/modelo, marca, categoría y SKU (sin nombres de color)
    const haystack = `${normTitle} ${normSubtitle} ${normBrand} ${normCat} ${skusText}`;
    const matchesAllTerms = terms.every((term) => haystack.includes(term));
    if (!matchesAllTerms) continue;

    // Prioridad y relevancia (menor valor = mayor relevancia)
    let score = 100;
    if (normTitle === cleanQuery) {
      score = 0; // Coincidencia exacta con el título
    } else if (normTitle.startsWith(cleanQuery)) {
      score = 10; // El título empieza por el término buscado
    } else if (normTitle.includes(cleanQuery)) {
      score = 20; // El título contiene el término buscado
    } else if (skus.some((sku) => sku === cleanQuery)) {
      score = 30; // Coincidencia exacta de SKU
    } else if (skus.some((sku) => sku.startsWith(cleanQuery))) {
      score = 40; // El SKU empieza por el término
    } else if (skusText.includes(cleanQuery)) {
      score = 50; // El SKU contiene el término
    } else if (normCat.includes(cleanQuery) || normBrand.includes(cleanQuery)) {
      score = 60; // Marca o categoría
    }

    matches.push({ product, score });
  }

  matches.sort((a, b) => a.score - b.score);
  return matches.slice(0, limit).map((m) => m.product);
}

let catalogPromise = null;

// Una sola consulta por carga de página, compartida entre componentes.
export function loadCatalog() {
  if (!catalogPromise) {
    catalogPromise = fetchCatalog().catch((error) => {
      catalogPromise = null;
      throw error;
    });
  }
  return catalogPromise;
}

export function useCatalog() {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });

  useEffect(() => {
    let active = true;
    loadCatalog().then(
      (data) => active && setState({ status: 'ready', data, error: null }),
      (error) => active && setState({ status: 'error', data: null, error }),
    );
    return () => {
      active = false;
    };
  }, []);

  return state;
}

let settingsPromise = null;

function loadSiteSettings() {
  if (!settingsPromise) {
    settingsPromise = (async () => {
      if (!client) throw new Error('La conexión con la base de datos no está configurada.');
      const { data, error } = await client.from('site_settings').select('key, value');
      if (error) throw error;
      return Object.fromEntries(data.map((row) => [row.key, row.value]));
    })().catch((error) => {
      settingsPromise = null;
      throw error;
    });
  }
  return settingsPromise;
}

export function useSiteSettings() {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });

  useEffect(() => {
    let active = true;
    loadSiteSettings().then(
      (data) => active && setState({ status: 'ready', data, error: null }),
      (error) => active && setState({ status: 'error', data: null, error }),
    );
    return () => {
      active = false;
    };
  }, []);

  return state;
}
