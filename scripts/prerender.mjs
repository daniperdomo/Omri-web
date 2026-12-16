// Se ejecuta después de `vite build`. Genera un index.html por marca, categoría
// y producto con su título, descripción e imagen, para que WhatsApp, Instagram y
// Google muestren la vista previa correcta (sus robots no ejecutan JavaScript).
// La página sigue siendo la misma web: React arranca encima de este HTML.
//
// SITE_URL (opcional, recomendado): dominio público, p. ej. https://omri.com.ve.
// WhatsApp solo muestra la imagen si su dirección es absoluta.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { loadEnv } from 'vite';
import { catalogMeta, homeMeta, productMeta, renderHeadTags, sitemapMeta } from '../src/lib/seo.js';

const CF_ASSETS = path.resolve('.cloudflare/output/v1/workers/default/assets');
const DIST = existsSync(path.join(CF_ASSETS, 'index.html')) ? CF_ASSETS : path.resolve('dist');
const SEO_BLOCK = /<!-- seo -->[\s\S]*?<!-- \/seo -->/;
const HIDDEN_BRAND_SLUGS = new Set(['genericos']);

const env = { ...loadEnv('production', process.cwd(), ''), ...process.env };
const siteUrl = (env.SITE_URL || env.CF_PAGES_URL || '').replace(/\/$/, '');

const bySortOrder = (a, b) => a.sort_order - b.sort_order;

function coverImage(product) {
  const variant = [...product.product_variants].sort(bySortOrder)[0];
  if (!variant) return null;
  const images = [...variant.product_images].sort(bySortOrder);
  return (images.find((img) => img.is_primary) || images[0])?.url ?? null;
}

async function fetchCatalog() {
  const client = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const [brands, categories, products] = await Promise.all([
    client.from('brands').select('id, slug, name, tagline, description'),
    client.from('categories').select('id, brand_id, slug, name'),
    client
      .from('products')
      .select(
        'slug, title, description, price_usd, category_id, product_variants ( sort_order, product_images ( url, sort_order, is_primary ) )',
      ),
  ]);
  for (const res of [brands, categories, products]) if (res.error) throw res.error;
  return { brands: brands.data, categories: categories.data, products: products.data };
}

function pages({ brands, categories, products }) {
  const visibleBrands = brands.filter((b) => !HIDDEN_BRAND_SLUGS.has(String(b.slug || '').toLowerCase()));
  const brandById = new Map(visibleBrands.map((b) => [b.id, b]));
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const list = [
    { route: '/', meta: homeMeta() },
    { route: '/mapa-del-sitio', meta: sitemapMeta() },
  ];

  for (const brand of visibleBrands) {
    const brandProducts = products.filter((p) => brandById.get(categoryById.get(p.category_id)?.brand_id) === brand);
    list.push({
      route: `/${brand.slug}`,
      meta: catalogMeta({
        brandName: brand.name,
        description: brand.description || brand.tagline,
        image: brandProducts.map(coverImage).find(Boolean),
      }),
    });
  }

  for (const category of categories) {
    const brand = brandById.get(category.brand_id);
    if (!brand) continue;
    const categoryProducts = products.filter((p) => p.category_id === category.id);
    list.push({
      route: `/${brand.slug}/${category.slug}`,
      meta: catalogMeta({
        brandName: brand.name,
        categoryName: category.name,
        description: brand.description || brand.tagline,
        image: categoryProducts.map(coverImage).find(Boolean),
      }),
    });
  }

  for (const product of products) {
    const brand = brandById.get(categoryById.get(product.category_id)?.brand_id);
    if (!brand) continue;
    list.push({
      route: `/producto/${product.slug}`,
      meta: productMeta({
        title: product.title,
        brandName: brand.name,
        price: Number(product.price_usd),
        description: product.description,
        image: coverImage(product),
      }),
    });
  }

  return list;
}

async function main() {
  if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) {
    console.warn('[prerender] Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY; se omiten las vistas previas.');
    return;
  }
  if (!siteUrl) {
    console.warn('[prerender] SITE_URL no está definido: og:url se omite y las imágenes locales quedan con ruta relativa.');
  }

  const template = await readFile(path.join(DIST, 'index.html'), 'utf8');
  if (!SEO_BLOCK.test(template)) throw new Error('index.html no contiene el bloque <!-- seo -->');

  const list = pages(await fetchCatalog());
  for (const { route, meta } of list) {
    let html = template.replace(SEO_BLOCK, `<!-- seo -->\n    ${renderHeadTags(meta, { siteUrl, path: route })}\n    <!-- /seo -->`);
    if (route === '/') {
      html = html.replace(
        '</head>',
        `    <link rel="preload" as="image" href="/slide4-hero.webp" type="image/webp" fetchpriority="high" />\n  </head>`,
      );
    }
    const dir = path.join(DIST, ...route.split('/').filter(Boolean));
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'index.html'), html);
  }

  if (siteUrl) {
    const urls = list.map(({ route }) => `  <url><loc>${siteUrl}${encodeURI(route)}</loc></url>`).join('\n');
    await writeFile(
      path.join(DIST, 'sitemap.xml'),
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    );
    await writeFile(
      path.join(DIST, 'robots.txt'),
      `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
    );
  }

  console.log(`[prerender] ${list.length} páginas con vista previa generadas en ${path.relative(process.cwd(), DIST)}/.`);
}

main().catch((error) => {
  console.error('[prerender] Error:', error.message || error);
  process.exit(1);
});
