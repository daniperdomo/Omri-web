// @ts-nocheck -- Esta Edge Function corre en Deno (Supabase), no en Node/Vite.
// =============================================================================
// OMRI · Checkout Público Web + Conciliación Pago Móvil BDV
//
// Acciones:
//   - GET / POST { action: 'config', items? }
//       Devuelve tasa BCV oficial (con respaldo a exchange_rates), datos públicos
//       de destino Pago Móvil desde erp_settings + site_settings y validación de
//       disponibilidad/precios del carrito.
//   - POST { action: 'submit', items, customer, shipping, payment, note? }
//       1. Valida productos, precios reales y stock desde Supabase.
//       2. Calcula total USD y total Bs. usando la tasa oficial BCV (respaldo exchange_rates).
//       3. Bloquea reuso de Pagos Móviles ya vinculados a ventas POS o pedidos web.
//       4. Concilia contra el API P2C del Banco de Venezuela (BDV_API_KEY en Secrets).
//       5. Si BDV aprueba (1000): guarda web_orders (pagado) + web_order_lines + customers
//          y enlaza bdv_reconciliations.web_order_id.
//       6. Si BDV rechaza (1010): registra intento rechazado y bloquea la orden.
//       7. Si BDV tiene caída técnica (5xx/timeout/401): registra el pedido como
//          pendiente_verificacion para no perder al cliente que ya transfirió.
// =============================================================================

import { createClient } from 'jsr:@supabase/supabase-js@2';

const BCV_API_URL = 'https://ve.dolarapi.com/v1/dolares/oficial';
const BDV_QA_URL = 'https://bdvconciliacionqa.banvenez.com:444/getMovement/v2';
const BDV_PROD_URL = 'https://bdvconciliacion.banvenez.com:443/getMovement';
const BDV_DEFAULT_QA_KEY = '96R7T1T5J2134T5YFC2GF15SDFG4BD1Z';
const BDV_QA_DEST_PHONE = '04127654321';
const BDV_QA_DATE = '2023-02-12';
const BDV_TIMEOUT_MS = 15_000;
const BCV_TIMEOUT_MS = 5_000;
const FREE_SHIPPING_USD = 100;
const DEFAULT_BANK_LABEL = 'Banco de Venezuela (0102)';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHONE_RE = /^04(12|14|16|22|24|26)\d{7}$/;
const BANK_RE = /^\d{4}$/;
const REF_RE = /^\d{4,8}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CEDULA_RE = /^[VEJGP]\d{5,10}$/;
const DOC_TYPES = new Set(['V', 'E', 'J', 'G', 'C', 'P']);
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const cleanText = (v: unknown, maxLen = 200) =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);

function caracasDateString(date = new Date()): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Caracas',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(date)
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function diffCalendarDays(fromYmd: string, toYmd: string): number {
  const a = Date.parse(`${fromYmd}T12:00:00Z`);
  const b = Date.parse(`${toYmd}T12:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

function normalizePhone(raw: unknown): string {
  let digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('58') && digits.length === 12) {
    digits = `0${digits.slice(2)}`;
  } else if (digits.length === 10 && digits.startsWith('4')) {
    digits = `0${digits}`;
  }
  return digits;
}

function normalizeCedula(raw: unknown): string {
  const clean = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  if (/^\d{5,10}$/.test(clean)) return `V${clean}`;
  return clean;
}

function referencesMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  const ra = String(a ?? '').replace(/\D/g, '');
  const rb = String(b ?? '').replace(/\D/g, '');
  if (!ra || !rb) return false;
  if (ra === rb) return true;
  return ra.endsWith(rb) || rb.endsWith(ra);
}

async function fetchAuthoritativeRate(adminClient) {
  try {
    const res = await fetch(BCV_API_URL, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(BCV_TIMEOUT_MS),
    });
    if (res.ok) {
      const payload = await res.json();
      const rate = Number(payload?.promedio);
      if (Number.isFinite(rate) && rate > 0) {
        return {
          rate,
          source: 'bcv' as const,
          updatedAt: payload?.fechaActualizacion ?? null,
        };
      }
    }
  } catch {
    // Fallback below
  }

  try {
    const { data, error } = await adminClient
      .from('exchange_rates')
      .select('rate_ves, effective_at')
      .order('effective_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!error && data) {
      const rate = Number(data.rate_ves);
      if (Number.isFinite(rate) && rate > 0) {
        return {
          rate,
          source: 'exchange_rates' as const,
          updatedAt: data.effective_at ?? null,
        };
      }
    }
  } catch {
    // Ignore
  }

  return null;
}

async function loadCheckoutConfig(adminClient) {
  const [erpRes, siteRes, rateInfo] = await Promise.all([
    adminClient
      .from('erp_settings')
      .select('bdv_enabled, bdv_environment, bdv_destination_phone')
      .eq('id', true)
      .maybeSingle(),
    adminClient
      .from('site_settings')
      .select('key, value')
      .in('key', ['pago_movil_bank', 'pago_movil_phone', 'pago_movil_rif']),
    fetchAuthoritativeRate(adminClient),
  ]);

  const erp = erpRes.data ?? null;
  const siteMap: Record<string, string> = {};
  for (const row of siteRes.data ?? []) {
    siteMap[row.key] = String(row.value ?? '').trim();
  }

  const env: 'qa' | 'prod' = erp?.bdv_environment === 'prod' ? 'prod' : 'qa';
  const configuredPhone = normalizePhone(erp?.bdv_destination_phone || siteMap.pago_movil_phone || '');
  const destinationPhone = env === 'qa' ? BDV_QA_DEST_PHONE : configuredPhone;

  return {
    rateInfo,
    env,
    bdvEnabled: Boolean(erp?.bdv_enabled),
    destinationPhone,
    paymentBank: siteMap.pago_movil_bank || DEFAULT_BANK_LABEL,
    paymentRif: siteMap.pago_movil_rif || '',
  };
}

async function resolveCartItems(adminClient, rawItems: unknown) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { error: 'Tu carrito está vacío.', lines: [], unavailable: [] };
  }
  if (rawItems.length > 50) {
    return { error: 'El pedido supera el límite de 50 artículos distintos.', lines: [], unavailable: [] };
  }

  const parsed = [];
  for (const item of rawItems) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    const variantId = typeof raw.variantId === 'string' && UUID_RE.test(raw.variantId.trim()) ? raw.variantId.trim() : null;
    const sku = cleanText(raw.sku, 80) || null;
    const slug = cleanText(raw.slug, 140) || null;
    const quantity = Math.floor(Number(raw.quantity));
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 99) {
      return { error: 'Las cantidades de los productos deben estar entre 1 y 99.', lines: [], unavailable: [] };
    }
    if (!variantId && !sku && !slug) {
      return { error: 'Hay un producto sin identificador válido en el carrito.', lines: [], unavailable: [] };
    }
    parsed.push({
      key: cleanText(raw.key, 120) || variantId || sku || slug || '',
      variantId,
      sku,
      slug,
      quantity,
      fallbackTitle: cleanText(raw.title, 160) || 'Producto',
    });
  }

  if (parsed.length === 0) {
    return { error: 'Tu carrito está vacío.', lines: [], unavailable: [] };
  }

  const variantIds = [...new Set(parsed.map((p) => p.variantId).filter(Boolean))] as string[];
  const skus = [...new Set(parsed.filter((p) => !p.variantId && p.sku).map((p) => p.sku))] as string[];
  const slugs = [...new Set(parsed.filter((p) => !p.variantId && !p.sku && p.slug).map((p) => p.slug))] as string[];

  const variantSelect =
    'id, product_id, sku, name, in_stock, sort_order, product:products ( id, slug, title, price_usd, availability, is_active )';

  const queries = [];
  if (variantIds.length > 0) {
    queries.push(adminClient.from('product_variants').select(variantSelect).in('id', variantIds));
  } else {
    queries.push(Promise.resolve({ data: [], error: null }));
  }

  if (skus.length > 0) {
    queries.push(adminClient.from('product_variants').select(variantSelect).in('sku', skus));
  } else {
    queries.push(Promise.resolve({ data: [], error: null }));
  }

  if (slugs.length > 0) {
    queries.push(
      adminClient
        .from('products')
        .select('id, slug, title, price_usd, availability, is_active, product_variants ( id, product_id, sku, name, in_stock, sort_order )')
        .in('slug', slugs),
    );
  } else {
    queries.push(Promise.resolve({ data: [], error: null }));
  }

  const [byIdRes, bySkuRes, bySlugRes] = await Promise.all(queries);
  if (byIdRes.error || bySkuRes.error || bySlugRes.error) {
    throw byIdRes.error || bySkuRes.error || bySlugRes.error;
  }

  const variantById = new Map<string, Record<string, unknown>>();
  const variantBySku = new Map<string, Record<string, unknown>>();
  const defaultVariantBySlug = new Map<string, Record<string, unknown>>();

  const unwrapProduct = (p: unknown) => (Array.isArray(p) ? p[0] : p) ?? null;

  for (const row of [...(byIdRes.data ?? []), ...(bySkuRes.data ?? [])]) {
    const prod = unwrapProduct(row.product);
    const normalized = { ...row, product: prod };
    variantById.set(row.id, normalized);
    if (row.sku) variantBySku.set(String(row.sku).toLowerCase(), normalized);
  }

  for (const prod of bySlugRes.data ?? []) {
    const variants = [...(prod.product_variants ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const first = variants[0];
    if (first) {
      const normalized = {
        ...first,
        product: {
          id: prod.id,
          slug: prod.slug,
          title: prod.title,
          price_usd: prod.price_usd,
          availability: prod.availability,
          is_active: prod.is_active,
        },
      };
      variantById.set(first.id, normalized);
      defaultVariantBySlug.set(String(prod.slug).toLowerCase(), normalized);
    }
  }

  // Merge quantities by resolved variant_id
  const mergedByVariant = new Map<string, { variant: Record<string, unknown>; quantity: number; keys: string[] }>();
  const unavailable: Array<{ key: string; title: string; reason: string; availableQty: number | null }> = [];

  for (const item of parsed) {
    const found =
      (item.variantId && variantById.get(item.variantId)) ||
      (item.sku && variantBySku.get(item.sku.toLowerCase())) ||
      (item.slug && defaultVariantBySlug.get(item.slug.toLowerCase())) ||
      null;

    if (!found || !found.product) {
      unavailable.push({
        key: item.key,
        title: item.fallbackTitle,
        reason: 'Este producto ya no está disponible en el catálogo.',
        availableQty: 0,
      });
      continue;
    }

    const existing = mergedByVariant.get(String(found.id));
    if (existing) {
      existing.quantity += item.quantity;
      existing.keys.push(item.key);
    } else {
      mergedByVariant.set(String(found.id), {
        variant: found,
        quantity: item.quantity,
        keys: [item.key],
      });
    }
  }

  const resolvedIds = [...mergedByVariant.keys()];
  const stockByVariant = new Map<string, { total: number; tracked: boolean }>();

  if (resolvedIds.length > 0) {
    const { data: activeLocs, error: locErr } = await adminClient
      .from('locations')
      .select('id')
      .eq('is_active', true);
    if (locErr) throw locErr;
    const activeLocIds = (activeLocs ?? []).map((l) => l.id);

    const { data: stockRows, error: stockErr } =
      activeLocIds.length > 0
        ? await adminClient
            .from('stock_levels')
            .select('variant_id, quantity')
            .in('variant_id', resolvedIds)
            .in('location_id', activeLocIds)
        : { data: [], error: null };

    if (stockErr) throw stockErr;

    for (const row of stockRows ?? []) {
      const cur = stockByVariant.get(row.variant_id) ?? { total: 0, tracked: true };
      cur.total += Number(row.quantity) || 0;
      stockByVariant.set(row.variant_id, cur);
    }
  }

  const lines = [];
  for (const [vid, entry] of mergedByVariant.entries()) {
    const v = entry.variant;
    const p = v.product as Record<string, unknown>;
    const priceUsd = round2(Number(p.price_usd));
    const stockInfo = stockByVariant.get(vid) ?? null;
    const tracked = Boolean(stockInfo?.tracked);
    const availableQty = tracked ? stockInfo!.total : null;
    const displayLabel = v.name ? `${p.title} (${v.name})` : String(p.title);

    let isAvailable = true;
    let reason = '';

    if (!p.is_active) {
      isAvailable = false;
      reason = 'Producto desactivado del catálogo.';
    } else if (!(priceUsd > 0)) {
      isAvailable = false;
      reason = 'Producto sin precio configurado.';
    } else if (v.in_stock === false) {
      isAvailable = false;
      reason = 'Agotado actualmente.';
    } else if (tracked && availableQty! < entry.quantity) {
      isAvailable = false;
      reason =
        availableQty === 0
          ? 'Agotado actualmente.'
          : `Solo ${availableQty === 1 ? 'queda 1 unidad disponible' : `quedan ${availableQty} unidades disponibles`}.`;
    } else if (v.in_stock === null && p.availability !== 'disponible') {
      isAvailable = false;
      reason = p.availability === 'proximamente' ? 'Próximamente disponible.' : 'Agotado actualmente.';
    }

    if (!isAvailable) {
      unavailable.push({
        key: entry.keys[0],
        title: displayLabel,
        reason,
        availableQty: tracked ? availableQty : 0,
      });
    }

    lines.push({
      keys: entry.keys,
      productId: String(p.id),
      variantId: vid,
      slug: String(p.slug),
      sku: v.sku ? String(v.sku) : null,
      title: String(p.title),
      colorName: v.name ? String(v.name) : null,
      quantity: entry.quantity,
      unitPriceUsd: priceUsd,
      lineTotalUsd: round2(priceUsd * entry.quantity),
      available: isAvailable,
      availableQty,
      reason: isAvailable ? null : reason,
    });
  }

  return { error: null, lines, unavailable };
}

async function callBdvEndpoint(
  url: string,
  payload: Record<string, unknown>,
  apiKey: string | null,
): Promise<{
  ok: boolean;
  httpStatus: number;
  data: Record<string, unknown> | null;
  rawText: string;
  networkError: string | null;
  durationMs: number;
}> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey !== null) {
    headers['X-API-Key'] = apiKey;
  }

  const startedAt = Date.now();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(BDV_TIMEOUT_MS),
    });
    const rawText = await res.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }
    return {
      ok: true,
      httpStatus: res.status,
      data: parsed,
      rawText,
      networkError: null,
      durationMs: Date.now() - startedAt,
    };
  } catch (err) {
    const msg =
      err?.name === 'TimeoutError' || err?.name === 'AbortError'
        ? 'Tiempo de espera agotado al conectar con Banco de Venezuela (15 s).'
        : `No se pudo conectar con Banco de Venezuela: ${err?.message || String(err)}`;
    return {
      ok: false,
      httpStatus: 0,
      data: null,
      rawText: '',
      networkError: msg,
      durationMs: Date.now() - startedAt,
    };
  }
}

async function findOrCreateCustomerSafe(adminClient, { docType, docNumber, fullName, fullAddress, phone, email }) {
  try {
    const cleanDoc = docNumber.toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (!DOC_TYPES.has(docType) || !/^[0-9A-Z]{5,15}$/.test(cleanDoc)) return null;

    const { data: existing, error: selectErr } = await adminClient
      .from('customers')
      .select('id')
      .eq('doc_type', docType)
      .eq('doc_number', cleanDoc)
      .maybeSingle();

    if (!selectErr && existing?.id) {
      return existing.id;
    }

    const { data: inserted, error: insertErr } = await adminClient
      .from('customers')
      .insert({
        doc_type: docType,
        doc_number: cleanDoc,
        name: fullName,
        address: fullAddress,
        phone,
        email: email.toLowerCase(),
        created_by_email: 'web-checkout',
      })
      .select('id')
      .single();

    if (insertErr) {
      // Handle race condition if created concurrently
      const { data: retry } = await adminClient
        .from('customers')
        .select('id')
        .eq('doc_type', docType)
        .eq('doc_number', cleanDoc)
        .maybeSingle();
      if (retry?.id) return retry.id;
      console.warn('web-checkout findOrCreateCustomer warning:', insertErr.message);
      return null;
    }
    return inserted?.id ?? null;
  } catch (err) {
    console.warn('web-checkout findOrCreateCustomer exception:', err?.message || err);
    return null;
  }
}

async function persistWebOrder(
  adminClient,
  {
    status,
    paymentStatus,
    customerId,
    bdvReconciliationId,
    customer,
    shipping,
    rateInfo,
    subtotalUsd,
    amountVes,
    payment,
    destinationPhone,
    env,
    bdvMessage,
    note,
    lines,
  },
) {
  const freeShipping = subtotalUsd >= FREE_SHIPPING_USD;
  const shippingCostLabel = freeShipping
    ? 'Gratis'
    : shipping.method === 'delivery-pzo'
      ? 'Por coordinar'
      : 'Cobro en destino';

  const { data: order, error: orderErr } = await adminClient
    .from('web_orders')
    .insert({
      status,
      payment_method: 'pago_movil',
      payment_status: paymentStatus,
      customer_id: customerId,
      bdv_reconciliation_id: bdvReconciliationId,
      customer_email: customer.email,
      customer_doc_type: customer.docType,
      customer_doc_number: customer.docNumber,
      customer_name: customer.fullName,
      customer_phone: customer.phone,
      customer_company: customer.company || null,
      marketing_opt_in: customer.marketingOptIn,
      shipping_method: shipping.method,
      shipping_state: shipping.stateName,
      shipping_city: shipping.cityName,
      shipping_address: shipping.address,
      shipping_apartment: shipping.apartment || null,
      shipping_postal_code: shipping.postalCode || null,
      zoom_office_id: shipping.zoomOfficeId ?? null,
      zoom_office_label: shipping.zoomOfficeLabel || null,
      shipping_cost_label: shippingCostLabel,
      free_shipping: freeShipping,
      exchange_rate_ves: rateInfo.rate,
      exchange_rate_source: rateInfo.source,
      subtotal_usd: subtotalUsd,
      total_usd: subtotalUsd,
      total_ves: amountVes,
      pm_bank_code: payment.bankCode,
      pm_payer_phone: payment.payerPhone,
      pm_payer_cedula: payment.payerCedula,
      pm_reference: payment.confirmedRef || payment.reference,
      pm_payment_date: payment.paymentDate,
      pm_destination_phone: destinationPhone,
      bdv_environment: env,
      bdv_message: bdvMessage || null,
      customer_note: note || null,
    })
    .select('id, number, code, status, payment_status, created_at, total_usd, total_ves')
    .single();

  if (orderErr || !order) {
    throw new Error(`No se pudo registrar el pedido: ${orderErr?.message || 'error interno'}`);
  }

  const lineRows = lines.map((l) => ({
    order_id: order.id,
    product_id: l.productId,
    variant_id: l.variantId,
    sku: l.sku,
    product_title: l.title,
    color_name: l.colorName,
    quantity: l.quantity,
    unit_price_usd: l.unitPriceUsd,
    line_total_usd: l.lineTotalUsd,
  }));

  const { error: linesErr } = await adminClient.from('web_order_lines').insert(lineRows);
  if (linesErr) {
    await adminClient.from('web_orders').delete().eq('id', order.id);
    throw new Error(`No se pudieron guardar los productos del pedido: ${linesErr.message}`);
  }

  if (bdvReconciliationId) {
    await adminClient
      .from('bdv_reconciliations')
      .update({
        web_order_id: order.id,
        ...(paymentStatus === 'verified' ? { linked_at: new Date().toISOString() } : {}),
      })
      .eq('id', bdvReconciliationId);
  }

  return order;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    return json(405, { error: 'Method Not Allowed' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    return json(500, { error: 'Faltan variables internas de Supabase en la Edge Function.' });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let body: Record<string, unknown> = {};
  if (req.method === 'POST') {
    try {
      body = await req.json();
    } catch {
      return json(400, { error: 'Cuerpo JSON inválido.' });
    }
  }

  const action = req.method === 'GET' ? 'config' : String(body.action || 'config');

  // ---------------------------------------------------------------------------
  // ACCIÓN: config / quote -> tasa BCV en vivo, destino Pago Móvil y stock real
  // ---------------------------------------------------------------------------
  if (action === 'config' || action === 'quote') {
    try {
      const config = await loadCheckoutConfig(adminClient);
      let itemsStatus = null;

      if (Array.isArray(body.items) && body.items.length > 0) {
        const resolved = await resolveCartItems(adminClient, body.items);
        if (!resolved.error) {
          itemsStatus = {
            lines: resolved.lines.map((l) => ({
              keys: l.keys,
              variantId: l.variantId,
              sku: l.sku,
              title: l.title,
              colorName: l.colorName,
              unitPriceUsd: l.unitPriceUsd,
              lineTotalUsd: l.lineTotalUsd,
              quantity: l.quantity,
              available: l.available,
              availableQty: l.availableQty,
              reason: l.reason,
            })),
            unavailable: resolved.unavailable,
          };
        }
      }

      return json(200, {
        ok: true,
        rate: config.rateInfo?.rate ?? null,
        rateSource: config.rateInfo?.source ?? null,
        rateUpdatedAt: config.rateInfo?.updatedAt ?? null,
        bdvEnabled: config.bdvEnabled,
        bdvEnvironment: config.env,
        freeShippingUsd: FREE_SHIPPING_USD,
        payment: {
          bank: config.paymentBank,
          phone: config.destinationPhone,
          rif: config.paymentRif,
        },
        ...(itemsStatus ? { itemsStatus } : {}),
      });
    } catch (err) {
      return json(500, {
        ok: false,
        error: `No se pudo cargar la configuración del checkout: ${err?.message || String(err)}`,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // ACCIÓN: submit -> valida stock, concilia Pago Móvil en BDV y guarda pedido
  // ---------------------------------------------------------------------------
  if (action !== 'submit') {
    return json(400, { error: `Acción no soportada: ${action}` });
  }

  // 1. Validar datos del cliente, entrega y Pago Móvil
  const rawCustomer = (body.customer && typeof body.customer === 'object' ? body.customer : {}) as Record<string, unknown>;
  const rawShipping = (body.shipping && typeof body.shipping === 'object' ? body.shipping : {}) as Record<string, unknown>;
  const rawPayment = (body.payment && typeof body.payment === 'object' ? body.payment : {}) as Record<string, unknown>;

  const email = cleanText(rawCustomer.email, 160).toLowerCase();
  const docType = cleanText(rawCustomer.docType, 2).toUpperCase();
  const docNumber = String(rawCustomer.docNumber ?? '')
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .slice(0, 15);
  const firstName = cleanText(rawCustomer.firstName, 80);
  const lastName = cleanText(rawCustomer.lastName, 80);
  const fullName = `${firstName} ${lastName}`.trim();
  const phone = normalizePhone(rawCustomer.phone);
  const company = cleanText(rawCustomer.company, 140);
  const marketingOptIn = Boolean(rawCustomer.marketingOptIn);

  if (!EMAIL_RE.test(email)) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'Ingresa un correo electrónico válido.' });
  }
  if (!DOC_TYPES.has(docType) || !/^[0-9A-Z]{5,15}$/.test(docNumber)) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'Ingresa una cédula o RIF válido (5 a 10 dígitos).' });
  }
  if (!firstName || !lastName || fullName.length < 2) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'Ingresa tu nombre y apellido.' });
  }
  if (!PHONE_RE.test(phone)) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'Ingresa un teléfono de contacto válido (11 dígitos).' });
  }

  const shippingMethod = String(rawShipping.method || 'zoom');
  if (shippingMethod !== 'zoom' && shippingMethod !== 'delivery-pzo') {
    return json(400, { ok: false, outcome: 'validation_error', error: 'Método de envío inválido.' });
  }
  const stateName = cleanText(rawShipping.stateName, 100);
  const cityName = cleanText(rawShipping.cityName, 100);
  const address = cleanText(rawShipping.address, 260);
  const apartment = cleanText(rawShipping.apartment, 140);
  const postalCode = cleanText(rawShipping.postalCode, 20);
  const zoomOfficeIdNum = Number(rawShipping.zoomOfficeId);
  const zoomOfficeId = Number.isInteger(zoomOfficeIdNum) && zoomOfficeIdNum > 0 ? zoomOfficeIdNum : null;
  const zoomOfficeLabel = cleanText(rawShipping.zoomOfficeLabel, 240);

  if (!stateName) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'Selecciona tu estado.' });
  }
  if (!cityName) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'Selecciona o escribe tu ciudad.' });
  }
  if (!address || address.length < 2) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'Ingresa tu dirección.' });
  }
  if (shippingMethod === 'zoom' && !zoomOfficeLabel) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'Selecciona la agencia ZOOM donde retirarás tu pedido.' });
  }

  const bankCode = String(rawPayment.bankCode ?? '').replace(/\D/g, '');
  const payerPhone = normalizePhone(rawPayment.payerPhone);
  const payerCedula = normalizeCedula(rawPayment.payerCedula);
  const rawReference = String(rawPayment.reference ?? '').replace(/\D/g, '');
  const reference = rawReference.length > 8 ? rawReference.slice(-8) : rawReference;
  const todayCaracas = caracasDateString();
  const paymentDate = cleanText(rawPayment.paymentDate || todayCaracas, 10);
  // Igual que Omri-sistema POS (probado en Producción con BDV): reqCed = false
  // evita falsos rechazos cuando el cliente paga desde cuenta de un familiar/empresa.
  const reqCed = false;
  const note = cleanText(body.note, 300);

  if (!BANK_RE.test(bankCode)) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'Selecciona el banco origen de tu Pago Móvil.' });
  }
  if (!PHONE_RE.test(payerPhone)) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'El teléfono pagador debe tener 11 dígitos válidos (ej. 04121234567).' });
  }
  if (!CEDULA_RE.test(payerCedula)) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'La cédula o RIF del pagador no tiene un formato válido (ej. V12345678).' });
  }
  if (!REF_RE.test(reference)) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'Ingresa los últimos 6 dígitos numéricos de la referencia del Pago Móvil.' });
  }
  if (!DATE_RE.test(paymentDate)) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'Fecha de pago inválida.' });
  }

  // 2. Validar carrito, precios reales y stock en Supabase
  let resolved;
  try {
    resolved = await resolveCartItems(adminClient, body.items);
  } catch (err) {
    return json(500, {
      ok: false,
      outcome: 'server_error',
      error: `No se pudo validar el catálogo en este momento: ${err?.message || String(err)}`,
    });
  }

  if (resolved.error) {
    return json(400, { ok: false, outcome: 'validation_error', error: resolved.error });
  }

  if (resolved.unavailable.length > 0) {
    const summary = resolved.unavailable.map((u) => `${u.title}: ${u.reason}`).join(' · ');
    return json(200, {
      ok: false,
      outcome: 'out_of_stock',
      unavailableItems: resolved.unavailable,
      message: `Algunos productos de tu carrito ya no tienen disponibilidad suficiente: ${summary}`,
    });
  }

  // 3. Cargar configuración BDV + tasa BCV oficial (con respaldo a exchange_rates)
  const config = await loadCheckoutConfig(adminClient);
  const { rateInfo, env, bdvEnabled, destinationPhone } = config;

  if (!rateInfo) {
    return json(503, {
      ok: false,
      outcome: 'rate_unavailable',
      message: 'No pudimos obtener la tasa de cambio oficial BCV en este momento. Intenta de nuevo en unos segundos.',
    });
  }

  // Validar fecha según ambiente (misma regla que bdv-conciliar)
  if (env === 'prod') {
    const daysAgo = diffCalendarDays(paymentDate, todayCaracas);
    if (daysAgo < 0 || daysAgo > 3) {
      return json(400, {
        ok: false,
        outcome: 'validation_error',
        error: 'La fecha del Pago Móvil debe ser de hoy o hasta 3 días anteriores (regla BDV).',
      });
    }
  } else if (paymentDate !== BDV_QA_DATE) {
    const daysAgo = diffCalendarDays(paymentDate, todayCaracas);
    if (daysAgo < 0 || daysAgo > 3) {
      return json(400, { ok: false, outcome: 'validation_error', error: 'Fecha fuera de rango para pruebas.' });
    }
  }

  const subtotalUsd = round2(resolved.lines.reduce((sum, l) => sum + l.lineTotalUsd, 0));
  const amountVes = round2(subtotalUsd * rateInfo.rate);
  if (!(subtotalUsd > 0) || !(amountVes > 0)) {
    return json(400, { ok: false, outcome: 'validation_error', error: 'El total del pedido debe ser mayor a 0.' });
  }

  const fullAddress = `${address}${apartment ? ` (${apartment})` : ''}, ${cityName}, ${stateName}`;
  const customerData = { email, docType, docNumber, firstName, lastName, fullName, phone, company, marketingOptIn };
  const shippingData = { method: shippingMethod, stateName, cityName, address, apartment, postalCode, zoomOfficeId, zoomOfficeLabel };
  const paymentData = { bankCode, payerPhone, payerCedula, reference, paymentDate, confirmedRef: reference };

  // 4. Evitar pedidos duplicados con el mismo Pago Móvil en web_orders
  const { data: dupOrders } = await adminClient
    .from('web_orders')
    .select('id, code, pm_reference, status')
    .neq('status', 'cancelado')
    .eq('pm_bank_code', bankCode)
    .eq('pm_payer_phone', payerPhone)
    .eq('pm_payment_date', paymentDate)
    .eq('total_ves', amountVes.toFixed(2))
    .order('created_at', { ascending: false })
    .limit(10);

  const dupOrder = (dupOrders ?? []).find((o) => referencesMatch(o.pm_reference, reference));
  if (dupOrder) {
    return json(200, {
      ok: false,
      outcome: 'already_used',
      orderCode: dupOrder.code,
      message: `Este Pago Móvil ya está registrado en el pedido ${dupOrder.code}. Si necesitas asistencia, contáctanos por WhatsApp.`,
    });
  }

  // 5. En Producción, revisar bdv_reconciliations antes de consultar BDV
  let reusedRecId: string | null = null;
  let reusedRef: string | null = null;
  let reusedMessage: string | null = null;

  if (env === 'prod' && PHONE_RE.test(destinationPhone)) {
    const { data: existingRows } = await adminClient
      .from('bdv_reconciliations')
      .select('id, sale_id, web_order_id, checked_by, reference, bdv_reference, amount_ves, bdv_message')
      .eq('environment', 'prod')
      .eq('status', 'verified')
      .eq('destination_phone', destinationPhone)
      .eq('payer_phone', payerPhone)
      .eq('bank_code', bankCode)
      .eq('payment_date', paymentDate)
      .eq('amount_ves', amountVes.toFixed(2))
      .order('created_at', { ascending: false })
      .limit(10);

    const matched = (existingRows ?? []).find(
      (r) => referencesMatch(r.reference, reference) || referencesMatch(r.bdv_reference, reference),
    );

    if (matched) {
      if (matched.sale_id || matched.web_order_id || matched.checked_by) {
        return json(200, {
          ok: false,
          outcome: 'already_used',
          message:
            'Este Pago Móvil ya fue verificado y utilizado en otra compra. Si crees que es un error, escríbenos por WhatsApp.',
        });
      }
      // Conciliación huérfana creada previamente por web-checkout (sin orden enlazada): reutilizar
      reusedRecId = matched.id;
      reusedRef = matched.bdv_reference || matched.reference;
      reusedMessage = matched.bdv_message || 'Pago verificado con Banco de Venezuela';
    }
  }

  const shippingLabel =
    shippingMethod === 'delivery-pzo'
      ? 'Delivery en Puerto Ordaz'
      : `ZOOM Retiro en agencia (${zoomOfficeLabel})`;

  const buildOrderResponse = (order, { outcome, bdvReference, bdvMessage, notice = null }) => ({
    ok: true,
    outcome,
    notice,
    order: {
      id: order.id,
      code: order.code,
      number: order.number,
      status: order.status,
      paymentStatus: order.payment_status,
      createdAt: order.created_at,
      totalUsd: Number(order.total_usd),
      totalVes: Number(order.total_ves),
      exchangeRate: rateInfo.rate,
      exchangeRateSource: rateInfo.source,
      bdvReference,
      bdvMessage,
      destinationPhone,
      shippingLabel,
      items: resolved.lines.map((l) => ({
        title: l.title,
        colorName: l.colorName,
        sku: l.sku,
        quantity: l.quantity,
        unitPriceUsd: l.unitPriceUsd,
        lineTotalUsd: l.lineTotalUsd,
      })),
    },
  });

  // Si ya recuperamos una conciliación verificada huérfana de web-checkout
  if (reusedRecId) {
    try {
      const customerId = await findOrCreateCustomerSafe(adminClient, {
        docType,
        docNumber,
        fullName,
        fullAddress,
        phone,
        email,
      });
      paymentData.confirmedRef = reusedRef || reference;
      const order = await persistWebOrder(adminClient, {
        status: 'pagado',
        paymentStatus: 'verified',
        customerId,
        bdvReconciliationId: reusedRecId,
        customer: customerData,
        shipping: shippingData,
        rateInfo,
        subtotalUsd,
        amountVes,
        payment: paymentData,
        destinationPhone,
        env,
        bdvMessage: reusedMessage,
        note,
        lines: resolved.lines,
      });
      return json(200, buildOrderResponse(order, { outcome: 'verified', bdvReference: paymentData.confirmedRef, bdvMessage: reusedMessage }));
    } catch (err) {
      return json(500, { ok: false, outcome: 'server_error', error: err?.message || 'No se pudo registrar el pedido.' });
    }
  }

  // 6. Consultar BDV (o guardar como pendiente_verificacion si BDV no está disponible técnicamente)
  const apiKey =
    env === 'prod'
      ? (Deno.env.get('BDV_API_KEY') || '').trim()
      : (Deno.env.get('BDV_QA_API_KEY') || BDV_DEFAULT_QA_KEY).trim();

  const savePendingOrder = async (errMsg: string, bdvHttpStatus: number | null, bdvCode: number | null, bdvResponse: unknown) => {
    let recId: string | null = null;
    if (PHONE_RE.test(destinationPhone)) {
      const { data: rec } = await adminClient
        .from('bdv_reconciliations')
        .insert({
          environment: env,
          status: 'error',
          location_id: null,
          destination_phone: destinationPhone,
          payer_phone: payerPhone,
          payer_cedula: payerCedula || null,
          req_ced: reqCed,
          bank_code: bankCode,
          reference,
          payment_date: paymentDate,
          amount_ves: amountVes,
          bdv_code: bdvCode,
          bdv_http_status: bdvHttpStatus,
          bdv_message: errMsg,
          bdv_response: bdvResponse,
          checked_by: null,
          checked_by_email: 'web-checkout',
        })
        .select('id')
        .single();
      recId = rec?.id ?? null;
    }

    const customerId = await findOrCreateCustomerSafe(adminClient, {
      docType,
      docNumber,
      fullName,
      fullAddress,
      phone,
      email,
    });

    const order = await persistWebOrder(adminClient, {
      status: 'pendiente_verificacion',
      paymentStatus: 'pending_verification',
      customerId,
      bdvReconciliationId: recId,
      customer: customerData,
      shipping: shippingData,
      rateInfo,
      subtotalUsd,
      amountVes,
      payment: paymentData,
      destinationPhone: destinationPhone || '00000000000',
      env,
      bdvMessage: errMsg,
      note,
      lines: resolved.lines,
    });

    return json(
      200,
      buildOrderResponse(order, {
        outcome: 'pending_verification',
        bdvReference: reference,
        bdvMessage: errMsg,
        notice:
          'El servicio de validación automática de Banco de Venezuela presentó una intermitencia temporal. Guardamos tu pedido y lo verificaremos manualmente a la brevedad.',
      }),
    );
  };

  if (!bdvEnabled || !PHONE_RE.test(destinationPhone) || !apiKey) {
    try {
      return await savePendingOrder(
        'Conciliación automática BDV temporalmente no disponible en el servidor.',
        null,
        null,
        null,
      );
    } catch (err) {
      return json(500, { ok: false, outcome: 'server_error', error: err?.message || 'No se pudo registrar el pedido.' });
    }
  }

  const targetUrl = env === 'prod' ? BDV_PROD_URL : BDV_QA_URL;
  const bdvPayload = {
    cedulaPagador: reqCed ? payerCedula : payerCedula || 'V00000000',
    telefonoPagador: payerPhone,
    telefonoDestino: destinationPhone,
    referencia: reference,
    fechaPago: paymentDate,
    importe: amountVes.toFixed(2),
    bancoOrigen: bankCode,
    reqCed,
  };

  const bdvRes = await callBdvEndpoint(targetUrl, bdvPayload, apiKey);

  // Caída técnica BDV: error de red, timeout, 5xx, JSON inválido o 401 de clave interna
  if (!bdvRes.ok || bdvRes.httpStatus >= 500 || !bdvRes.data || bdvRes.httpStatus === 401) {
    const bdvCode = bdvRes.data ? Number(bdvRes.data.code) : NaN;
    const errMsg =
      bdvRes.httpStatus === 401
        ? String(bdvRes.data?.message || 'Credenciales BDV inválidas (HTTP 401).')
        : bdvRes.networkError || `Banco de Venezuela respondió con error técnico (HTTP ${bdvRes.httpStatus}).`;
    const bdvBody = bdvRes.data ?? (bdvRes.rawText ? { raw: bdvRes.rawText.slice(0, 500) } : null);
    try {
      return await savePendingOrder(
        errMsg,
        bdvRes.httpStatus || null,
        Number.isFinite(bdvCode) ? bdvCode : null,
        bdvBody,
      );
    } catch (err) {
      return json(500, { ok: false, outcome: 'server_error', error: err?.message || 'No se pudo registrar el pedido.' });
    }
  }

  const bdvCode = Number(bdvRes.data.code);
  const bdvMessage = String(bdvRes.data.message || '').trim();

  // Aprobado por BDV: HTTP 200 + code 1000
  if (bdvRes.httpStatus === 200 && bdvCode === 1000) {
    const bdvData =
      bdvRes.data.data && typeof bdvRes.data.data === 'object'
        ? (bdvRes.data.data as Record<string, unknown>)
        : {};
    const confirmedRef = String(bdvData.referencia || reference).trim();

    const { data: insertedRec, error: recErr } = await adminClient
      .from('bdv_reconciliations')
      .insert({
        environment: env,
        status: 'verified',
        location_id: null,
        destination_phone: destinationPhone,
        payer_phone: payerPhone,
        payer_cedula: payerCedula || null,
        req_ced: reqCed,
        bank_code: bankCode,
        reference,
        bdv_reference: confirmedRef,
        payment_date: paymentDate,
        amount_ves: amountVes,
        bdv_code: 1000,
        bdv_http_status: 200,
        bdv_message: bdvMessage || 'Transacción realizada',
        bdv_response: bdvRes.data,
        checked_by: null,
        checked_by_email: 'web-checkout',
      })
      .select('id')
      .single();

    if (recErr || !insertedRec) {
      return json(500, {
        ok: false,
        outcome: 'server_error',
        error: `Tu pago fue aprobado por BDV, pero ocurrió un error guardando el registro (${recErr?.message || 'desconocido'}). Contáctanos por WhatsApp con tu referencia ${confirmedRef}.`,
      });
    }

    try {
      const customerId = await findOrCreateCustomerSafe(adminClient, {
        docType,
        docNumber,
        fullName,
        fullAddress,
        phone,
        email,
      });
      paymentData.confirmedRef = confirmedRef;
      const order = await persistWebOrder(adminClient, {
        status: 'pagado',
        paymentStatus: 'verified',
        customerId,
        bdvReconciliationId: insertedRec.id,
        customer: customerData,
        shipping: shippingData,
        rateInfo,
        subtotalUsd,
        amountVes,
        payment: paymentData,
        destinationPhone,
        env,
        bdvMessage: bdvMessage || 'Transacción realizada',
        note,
        lines: resolved.lines,
      });

      return json(
        200,
        buildOrderResponse(order, {
          outcome: 'verified',
          bdvReference: confirmedRef,
          bdvMessage: bdvMessage || 'Transacción realizada',
        }),
      );
    } catch (err) {
      console.error('web-checkout persist error after BDV 1000:', err?.message || err);
      return json(500, {
        ok: false,
        outcome: 'server_error',
        error: `Tu pago fue verificado por Banco de Venezuela (Ref. ${confirmedRef}), pero no pudimos guardar el pedido. Presiona Confirmar nuevamente o contáctanos por WhatsApp.`,
      });
    }
  }

  // Rechazado por BDV (code 1010 u otro rechazo bancario): NO se crea pedido
  const rejectMsg = bdvMessage || 'No pudimos validar tu Pago Móvil en Banco de Venezuela.';
  await adminClient.from('bdv_reconciliations').insert({
    environment: env,
    status: 'rejected',
    location_id: null,
    destination_phone: destinationPhone,
    payer_phone: payerPhone,
    payer_cedula: payerCedula || null,
    req_ced: reqCed,
    bank_code: bankCode,
    reference,
    payment_date: paymentDate,
    amount_ves: amountVes,
    bdv_code: Number.isFinite(bdvCode) ? bdvCode : null,
    bdv_http_status: bdvRes.httpStatus,
    bdv_message: rejectMsg,
    bdv_response: bdvRes.data,
    checked_by: null,
    checked_by_email: 'web-checkout',
  });

  const alreadyConciliatedAtBdv = /conciliado anteriormente/i.test(rejectMsg);
  const friendlyMessage = alreadyConciliatedAtBdv
    ? 'Este Pago Móvil ya fue conciliado anteriormente en Banco de Venezuela. Si ya completaste tu compra o crees que es un error, escríbenos por WhatsApp.'
    : `Banco de Venezuela no encontró un Pago Móvil con esos datos (${rejectMsg}). Verifica el banco origen, teléfono pagador, cédula, los últimos 6 dígitos de la referencia, la fecha y que el monto transferido sea exactamente Bs. ${amountVes.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`;

  return json(200, {
    ok: false,
    outcome: 'rejected',
    alreadyConciliatedAtBdv,
    code: Number.isFinite(bdvCode) ? bdvCode : null,
    message: friendlyMessage,
  });
});
