import { productMeta, renderHeadTags } from '../src/lib/seo.js';

const COMING_SOON = false;
const PREVIEW_COOKIE = 'omri_preview';
const PREVIEW_TOKEN = 'omri-9x4k2m';
const PUBLIC_ASSETS = new Set(['/isotipo-negro-omri.png', '/logo-negro-omri.png', '/favicon.ico']);
const BCV_API_URL = 'https://ve.dolarapi.com/v1/dolares/oficial';
const BCV_CACHE_TTL_SECONDS = 1800; // 30 minutos
const ZOOM_API_BASE_DEFAULT = 'https://api.zoom.red/canguroazul';
const ZOOM_CACHE_TTL_SECONDS = 86400; // 24 horas para catálogo de estados/ciudades/oficinas ZOOM
const SEO_CACHE_TTL_SECONDS = 1800; // 30 minutos para vistas previas de bots
const SITEMAP_CACHE_TTL_SECONDS = 3600; // 1 hora para sitemap.xml
const CANONICAL_ORIGIN = 'https://omrivzla.com';
const HIDDEN_BRAND_SLUGS = new Set(['genericos']);
const SEO_BLOCK = /<!-- seo -->[\s\S]*?<!-- \/seo -->/;
const PREVIEW_BOT_RE =
  /whatsapp|facebookexternalhit|facebot|instagram|twitterbot|telegrambot|slackbot|discordbot|linkedinbot|pinterest|googlebot|bingbot|applebot|duckduckbot|yandex|baiduspider|embedly|vkshare|skypeuripreview|meta-externalagent/i;

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

const COMING_SOON_HTML = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <link rel="icon" type="image/png" href="/isotipo-negro-omri.png" />
    <title>Omri — Trabajo en proceso</title>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        min-height: 100svh;
        display: grid;
        place-items: center;
        padding: 36px 20px;
        background: #ffffff;
        color: #18181b;
        font-family: Arial, Helvetica, sans-serif;
        -webkit-font-smoothing: antialiased;
      }
      main {
        max-width: 560px;
        width: 100%;
        text-align: center;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 28px;
      }
      h1 {
        font-size: clamp(1.9rem, 5vw, 2.6rem);
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #1c1917;
      }
      .omri-logo-wrap {
        width: min(260px, 70vw);
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .omri-logo {
        width: 100%;
        height: auto;
        display: block;
        margin: -22% 0;
      }
      .worker-scene {
        margin: 8px 0 12px;
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .jackhammer-svg {
        width: 130px;
        height: auto;
        overflow: visible;
      }
      .bounce {
        animation: jackhammer 0.16s infinite alternate ease-in-out;
        transform-origin: center bottom;
      }
      .hat-bob {
        animation: hatBob 0.16s infinite alternate ease-in-out;
        transform-origin: 62px 34px;
      }
      .dust {
        animation: dustPop 0.32s infinite ease-out;
        transform-origin: 36px 142px;
      }
      @keyframes jackhammer {
        0% { transform: translateY(0px); }
        100% { transform: translateY(2.5px); }
      }
      @keyframes hatBob {
        0% { transform: rotate(-2deg) translateY(0px); }
        100% { transform: rotate(2deg) translateY(2px); }
      }
      @keyframes dustPop {
        0% { opacity: 0.7; transform: scale(0.85); }
        100% { opacity: 0; transform: scale(1.25); }
      }
      @media (prefers-reduced-motion: reduce) {
        .bounce, .hat-bob, .dust { animation: none; }
      }
      .festive-line {
        font-size: clamp(1.65rem, 5.2vw, 2.55rem);
        font-weight: 700;
        line-height: 1.25;
        letter-spacing: -0.01em;
      }
      .festive-line span {
        text-decoration: underline;
        text-decoration-thickness: 3px;
        text-underline-offset: 4px;
      }
      .b { color: #2f4799; text-decoration-color: #2f4799; }
      .r { color: #e02424; text-decoration-color: #e02424; }
      .g { color: #54b435; text-decoration-color: #54b435; }
    </style>
  </head>
  <body>
    <main>
      <h1>Trabajo en proceso</h1>

      <div class="omri-logo-wrap">
        <img src="/logo-negro-omri.png" alt="Omri" class="omri-logo" />
      </div>

      <div class="worker-scene" aria-label="Muñeco navideño trabajando con taladro">
        <svg class="jackhammer-svg" viewBox="0 0 120 155" fill="none" xmlns="http://www.w3.org/2000/svg" role="img">
          <defs>
            <linearGradient id="metal" x1="22" y1="80" x2="48" y2="80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#9ca3af" />
              <stop offset="40%" stop-color="#f3f4f6" />
              <stop offset="75%" stop-color="#d1d5db" />
              <stop offset="100%" stop-color="#6b7280" />
            </linearGradient>
          </defs>

          <!-- Pequeñas líneas de vibración en el suelo -->
          <g class="dust" stroke="#9ca3af" stroke-width="1.8" stroke-linecap="round">
            <line x1="25" y1="142" x2="18" y2="138" />
            <line x1="47" y1="142" x2="54" y2="138" />
            <line x1="36" y1="145" x2="36" y2="149" />
          </g>

          <!-- Piernas del muñeco (apoyadas en el suelo) -->
          <path d="M84 96 L64 114 L64 139" stroke="#18181b" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M84 96 L78 120 L78 145" stroke="#18181b" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />

          <!-- Cuerpo, cabeza, brazos y taladro rebotando -->
          <g class="bounce">
            <!-- Torso inclinado hacia adelante -->
            <path d="M68 62 L84 96" stroke="#18181b" stroke-width="3.8" stroke-linecap="round" />

            <!-- Brazos agarrando el manubrio del taladro -->
            <path d="M71 66 L54 78 L39 78" stroke="#18181b" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M67 60 L48 72 L30 76" stroke="#18181b" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />

            <!-- Cabeza -->
            <circle cx="62" cy="46" r="12" fill="#18181b" />

            <!-- Gorro navideño -->
            <g class="hat-bob">
              <path d="M51 39 C54 22, 70 14, 83 18 C79 25, 76 31, 74 39 Z" fill="#dc2626" />
              <ellipse cx="62.5" cy="39.5" rx="13.5" ry="3.8" fill="#ffffff" stroke="#e5e7eb" stroke-width="0.8" />
              <circle cx="84.5" cy="18.5" r="4.2" fill="#ffffff" stroke="#e5e7eb" stroke-width="0.8" />
            </g>

            <!-- Taladro neumático (jackhammer) -->
            <rect x="24" y="75" width="24" height="4.5" rx="2.2" fill="#9ca3af" stroke="#4b5563" stroke-width="1" />
            <rect x="33.5" y="79" width="5" height="7" fill="#9ca3af" />
            <rect x="27" y="85" width="18" height="36" rx="6" fill="url(#metal)" stroke="#6b7280" stroke-width="1.2" />
            <rect x="30" y="121" width="12" height="6" rx="2" fill="#9ca3af" stroke="#6b7280" stroke-width="1" />
            <rect x="34" y="127" width="4" height="14" fill="#6b7280" />
            <rect x="31.5" y="139" width="9" height="3" rx="1.2" fill="#4b5563" />
          </g>
        </svg>
      </div>

      <p class="festive-line">
        <span class="b">¡Llega en&nbsp;</span><span class="r">E</span><span class="g">n</span><span class="r">e</span><span class="g">r</span><span class="r">o</span><span class="b">&nbsp;</span><span class="g">2</span><span class="r">0</span><span class="g">2</span><span class="r">7</span><span class="g">!</span>
      </p>
    </main>
  </body>
</html>`;

function hasPreviewCookie(request) {
  const cookieHeader = request.headers.get('Cookie') || '';
  return cookieHeader
    .split(';')
    .some((part) => part.trim() === `${PREVIEW_COOKIE}=${PREVIEW_TOKEN}`);
}

async function handleBcvRate(request, ctx) {
  if (request.method !== 'GET') {
    return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET' } });
  }

  const cache = caches.default;
  const cacheKey = new Request('https://omrivzla.com/api/bcv', { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  try {
    const upstream = await fetch(BCV_API_URL, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
      cf: { cacheTtl: BCV_CACHE_TTL_SECONDS, cacheEverything: true },
    });
    if (!upstream.ok) throw new Error(`HTTP ${upstream.status}`);

    const payload = await upstream.json();
    const rate = Number(payload?.promedio);
    if (!Number.isFinite(rate) || rate <= 0) throw new Error('Invalid rate payload');

    const response = Response.json(
      {
        rate,
        updatedAt: payload.fechaActualizacion ?? null,
        source: 'BCV',
      },
      {
        headers: {
          'Cache-Control': `public, max-age=${BCV_CACHE_TTL_SECONDS}, stale-while-revalidate=86400`,
          'X-Content-Type-Options': 'nosniff',
        },
      },
    );

    ctx?.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch {
    // Respaldo automático con la tasa más reciente de Supabase (exchange_rates)
    const fallbackRows = await supabaseGet(
      'exchange_rates?select=rate_ves,effective_at&order=effective_at.desc&limit=1',
    );
    const fallbackRate = Number(fallbackRows?.[0]?.rate_ves);
    if (Number.isFinite(fallbackRate) && fallbackRate > 0) {
      return Response.json(
        {
          rate: fallbackRate,
          updatedAt: fallbackRows[0].effective_at ?? null,
          source: 'exchange_rates',
        },
        {
          headers: {
            'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600',
            'X-Content-Type-Options': 'nosniff',
          },
        },
      );
    }

    return Response.json(
      { rate: null, error: 'No se pudo obtener la tasa BCV' },
      {
        status: 502,
        headers: {
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      },
    );
  }
}

async function zoomFetchJson(baseUrl, pathAndQuery) {
  const upstream = await fetch(`${baseUrl}${pathAndQuery}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(7000),
    cf: { cacheTtl: ZOOM_CACHE_TTL_SECONDS, cacheEverything: true },
  });
  if (!upstream.ok) throw new Error(`ZOOM HTTP ${upstream.status}`);
  const payload = await upstream.json();
  if (payload?.codrespuesta !== 'COD_000' || !Array.isArray(payload?.entidadRespuesta)) {
    return [];
  }
  return payload.entidadRespuesta;
}

const cleanZoomText = (str) => String(str || '').replace(/\s+/g, ' ').trim();

async function handleZoomApi(request, env, ctx, url) {
  if (request.method !== 'GET') {
    return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET' } });
  }

  const baseUrl = (env?.ZOOM_API_BASE || ZOOM_API_BASE_DEFAULT).replace(/\/$/, '');
  const subpath = url.pathname.replace(/^\/api\/zoom\/?/, '');

  const cache = caches.default;
  const cacheUrl = new URL(`/api/zoom/prod/${subpath}`, CANONICAL_ORIGIN);
  for (const [k, v] of url.searchParams.entries()) cacheUrl.searchParams.set(k, v);
  const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  try {
    let data = null;

    if (subpath === 'estados') {
      const rows = await zoomFetchJson(baseUrl, '/getEstados');
      data = rows
        .filter((row) => Number(row.codestado) !== 27 && cleanZoomText(row.nombre).toUpperCase() !== 'FLORIDA')
        .map((row) => ({
          id: Number(row.codestado),
          name: cleanZoomText(row.nombre),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'es'));
    } else if (subpath === 'ciudades') {
      const codestado = url.searchParams.get('codestado') || '';
      if (!/^\d+$/.test(codestado)) {
        return Response.json({ error: 'codestado inválido' }, { status: 400 });
      }
      const rows = await zoomFetchJson(
        baseUrl,
        `/getCiudades?filtro=nacional&codestado=${encodeURIComponent(codestado)}`,
      );
      data = rows
        .map((row) => ({
          id: Number(row.codciudad),
          name: cleanZoomText(row.nombre_ciudad),
          state: cleanZoomText(row.nombre_estado),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'es'));
    } else if (subpath === 'oficinas') {
      const codciudad = url.searchParams.get('codciudad') || '';
      if (!/^\d+$/.test(codciudad)) {
        return Response.json({ error: 'codciudad inválido' }, { status: 400 });
      }
      const [allOffices, geOffices] = await Promise.all([
        zoomFetchJson(baseUrl, `/getOficinas?codciudad=${encodeURIComponent(codciudad)}&codservicio=1`),
        zoomFetchJson(baseUrl, `/getOficinasGE?codigo_ciudad_destino=${encodeURIComponent(codciudad)}`).catch(
          () => [],
        ),
      ]);
      const addressById = new Map();
      for (const row of geOffices) {
        if (row.codoficina && row.direccion) {
          addressById.set(Number(row.codoficina), cleanZoomText(row.direccion));
        }
      }
      const seen = new Set();
      data = [];
      for (const row of allOffices) {
        const id = Number(row.codoficina);
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const name = cleanZoomText(row.nombre);
        const address = addressById.get(id) || null;
        data.push({
          id,
          name,
          address,
          label: address ? `${name} — ${address}` : name,
          type: Number(row.codtipoofi) || null,
        });
      }
    } else {
      return Response.json({ error: 'Ruta ZOOM no encontrada' }, { status: 404 });
    }

    const response = Response.json(
      { ok: true, items: data, source: 'ZOOM' },
      {
        headers: {
          'Cache-Control': `public, max-age=${ZOOM_CACHE_TTL_SECONDS}, stale-while-revalidate=86400`,
          'X-Content-Type-Options': 'nosniff',
        },
      },
    );
    ctx?.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch {
    return Response.json(
      { ok: false, items: [], error: 'No se pudo consultar el servicio de agencias ZOOM' },
      {
        status: 502,
        headers: {
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      },
    );
  }
}

function isPreviewBot(request) {
  return PREVIEW_BOT_RE.test(request.headers.get('User-Agent') || '');
}

async function supabaseGet(restPath) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${restPath}`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

const bySortOrder = (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0);

function pickProductImage(product, colorId) {
  const variants = [...(product.product_variants || [])].sort(bySortOrder);
  const chosen = (colorId && variants.find((v) => v.id === colorId)) || variants[0];
  if (!chosen) return null;
  const images = [...(chosen.product_images || [])].sort(bySortOrder);
  return (images.find((img) => img.is_primary) || images[0])?.url ?? null;
}

function withSecurityHeaders(response, noindex) {
  const headers = new Headers(response.headers);
  if (!headers.has('X-Content-Type-Options')) headers.set('X-Content-Type-Options', 'nosniff');
  if (!headers.has('X-Frame-Options')) headers.set('X-Frame-Options', 'DENY');
  if (!headers.has('Referrer-Policy')) headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (noindex) headers.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function handleBotProductSeo(request, env, ctx, url, rawSlug, { isLocal, noindex }) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;

  let slug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {
    slug = rawSlug;
  }

  const colorId = url.searchParams.get('color') || '';
  const shouldCache = !isLocal && !noindex;
  const cache = caches.default;
  const cacheUrl = new URL(`/__seo/producto/${encodeURIComponent(slug)}`, CANONICAL_ORIGIN);
  if (colorId) cacheUrl.searchParams.set('color', colorId);
  const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });

  if (shouldCache) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  }

  const select =
    'slug,title,description,price_usd,categories(name,brands(slug,name)),product_variants(id,sort_order,product_images(url,sort_order,is_primary))';
  const rows = await supabaseGet(
    `products?slug=eq.${encodeURIComponent(slug)}&select=${encodeURIComponent(select)}&limit=1`,
  );
  const product = rows?.[0];
  if (!product) return null;
  if (HIDDEN_BRAND_SLUGS.has(String(product.categories?.brands?.slug || '').toLowerCase())) return null;

  const baseRes = await env.ASSETS.fetch(new Request(new URL('/', url.origin), { method: 'GET' }));
  if (!baseRes.ok) return null;
  const template = await baseRes.text();
  if (!SEO_BLOCK.test(template)) return null;

  const siteUrl = isLocal ? url.origin : CANONICAL_ORIGIN;
  const brandName = product.categories?.brands?.name || product.categories?.name || 'Omri';
  const meta = productMeta({
    title: product.title,
    brandName,
    price: Number(product.price_usd),
    description: product.description,
    image: pickProductImage(product, colorId),
  });
  const html = template.replace(
    SEO_BLOCK,
    `<!-- seo -->\n    ${renderHeadTags(meta, { siteUrl, path: `/producto/${product.slug}` })}\n    <!-- /seo -->`,
  );

  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': `public, max-age=${SEO_CACHE_TTL_SECONDS}, stale-while-revalidate=86400`,
    'X-Content-Type-Options': 'nosniff',
  });
  if (noindex) headers.set('X-Robots-Tag', 'noindex, nofollow');

  const response = new Response(request.method === 'HEAD' ? null : html, { status: 200, headers });
  if (shouldCache && request.method === 'GET') {
    ctx?.waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}

async function handleDynamicSitemap(request, ctx, url, { isLocal, noindex }) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;

  const shouldCache = !isLocal && !noindex;
  const cache = caches.default;
  const cacheKey = new Request(`${CANONICAL_ORIGIN}/sitemap.xml`, { method: 'GET' });

  if (shouldCache) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  }

  const [brands, categories, products] = await Promise.all([
    supabaseGet('brands?select=id,slug&order=sort_order,name'),
    supabaseGet('categories?select=id,brand_id,slug&order=sort_order,name'),
    supabaseGet('products?select=slug,category_id'),
  ]);
  if (!brands || !categories || !products) return null;

  const siteUrl = isLocal ? url.origin : CANONICAL_ORIGIN;
  const visibleBrands = brands.filter((b) => !HIDDEN_BRAND_SLUGS.has(String(b.slug || '').toLowerCase()));
  const brandById = new Map(visibleBrands.map((b) => [b.id, b]));
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const routes = ['/', '/mapa-del-sitio'];

  for (const brand of visibleBrands) routes.push(`/${brand.slug}`);
  for (const category of categories) {
    const brand = brandById.get(category.brand_id);
    if (brand) routes.push(`/${brand.slug}/${category.slug}`);
  }
  for (const product of products) {
    const brand = brandById.get(categoryById.get(product.category_id)?.brand_id);
    if (brand) routes.push(`/producto/${product.slug}`);
  }

  const urls = routes.map((route) => `  <url><loc>${siteUrl}${encodeURI(route)}</loc></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

  const headers = new Headers({
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': `public, max-age=${SITEMAP_CACHE_TTL_SECONDS}, stale-while-revalidate=86400`,
    'X-Content-Type-Options': 'nosniff',
  });
  if (noindex) headers.set('X-Robots-Tag', 'noindex, nofollow');

  const response = new Response(request.method === 'HEAD' ? null : xml, { status: 200, headers });
  if (shouldCache && request.method === 'GET') {
    ctx?.waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}

async function serveApp(request, env, ctx, url, options) {
  if (request.method === 'GET' || request.method === 'HEAD') {
    if (url.pathname === '/sitemap.xml') {
      const sitemapRes = await handleDynamicSitemap(request, ctx, url, options);
      if (sitemapRes) return sitemapRes;
    }

    const productMatch = url.pathname.match(/^\/producto\/([^/]+)\/?$/);
    if (productMatch && isPreviewBot(request)) {
      const seoRes = await handleBotProductSeo(request, env, ctx, url, productMatch[1], options);
      if (seoRes) return seoRes;
    }
  }

  const response = await env.ASSETS.fetch(request);
  return withSecurityHeaders(response, options.noindex);
}

const WHATSAPP_VERIFY_TOKEN_DEFAULT = 'omri_wa_verify_2026';

async function handleWhatsAppWebhook(request, env, url) {
  if (request.method === 'GET') {
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    const challenge = url.searchParams.get('hub.challenge');
    const expectedToken = env?.WHATSAPP_VERIFY_TOKEN || WHATSAPP_VERIFY_TOKEN_DEFAULT;

    if (mode === 'subscribe' && token === expectedToken && challenge) {
      console.log(JSON.stringify({ event: 'whatsapp_webhook_verified' }));
      return new Response(challenge, {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    return new Response('Forbidden', { status: 403 });
  }

  if (request.method === 'POST') {
    let payload = null;
    try {
      payload = await request.json();
    } catch {
      return new Response('Bad Request', { status: 400 });
    }

    const entries = Array.isArray(payload?.entry) ? payload.entry : [];
    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const change of changes) {
        const value = change?.value || {};
        if (Array.isArray(value.statuses)) {
          for (const st of value.statuses) {
            console.log(
              JSON.stringify({
                event: 'whatsapp_status',
                status: st.status,
                recipient_id: st.recipient_id,
                id: st.id,
                errors: st.errors || null,
              }),
            );
          }
        }
        if (Array.isArray(value.messages)) {
          for (const msg of value.messages) {
            console.log(
              JSON.stringify({
                event: 'whatsapp_message',
                from: msg.from,
                type: msg.type,
                text: msg.text?.body || null,
                id: msg.id,
              }),
            );
          }
        }
      }
    }

    return new Response('OK', { status: 200, headers: { 'Cache-Control': 'no-store' } });
  }

  return new Response('Method Not Allowed', { status: 405 });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Redirección canónica: www.omrivzla.com → omrivzla.com (301)
    if (url.hostname === 'www.omrivzla.com') {
      url.hostname = 'omrivzla.com';
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    // Webhook de WhatsApp Cloud API (disponible incluso en modo "Trabajo en proceso")
    if (url.pathname === '/api/whatsapp/webhook') {
      return handleWhatsAppWebhook(request, env, url);
    }

    // Endpoint propio de tasa oficial BCV (cacheado en Cloudflare)
    if (url.pathname === '/api/bcv') {
      return handleBcvRate(request, ctx);
    }

    // Proxy público a Grupo ZOOM Venezuela (estados, ciudades y agencias)
    if (url.pathname.startsWith('/api/zoom/')) {
      return handleZoomApi(request, env, ctx, url);
    }

    // Enlace oculto para activar el modo preview privado en este navegador
    if (url.pathname === `/__preview/${PREVIEW_TOKEN}`) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: '/',
          'Set-Cookie': `${PREVIEW_COOKIE}=${PREVIEW_TOKEN}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`,
          'Cache-Control': 'no-store',
        },
      });
    }

    // Enlace para salir del modo preview y ver la pantalla pública
    if (url.pathname === '/__preview/salir') {
      return new Response(null, {
        status: 302,
        headers: {
          Location: '/',
          'Set-Cookie': `${PREVIEW_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
          'Cache-Control': 'no-store',
        },
      });
    }

    // En desarrollo local (localhost / 127.0.0.1) servir la web real directamente
    const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (isLocal) {
      return serveApp(request, env, ctx, url, { isLocal: true, noindex: false });
    }

    // Modo público activo: servir la tienda real a todos los visitantes e indexable por buscadores
    if (!COMING_SOON) {
      return serveApp(request, env, ctx, url, { isLocal: false, noindex: false });
    }

    // Modo mantenimiento ("Trabajo en proceso"): solo visible con cookie privada
    if (hasPreviewCookie(request) || PUBLIC_ASSETS.has(url.pathname)) {
      return serveApp(request, env, ctx, url, { isLocal: false, noindex: true });
    }

    // Visitantes públicos: pantalla de "Trabajo en proceso"
    return new Response(COMING_SOON_HTML, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
      },
    });
  },
};
