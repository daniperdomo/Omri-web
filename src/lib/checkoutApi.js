// Cliente para la Edge Function pública `web-checkout` en Supabase.
// Maneja cotización/tasa BCV oficial, validación de stock y conciliación real BDV.

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

async function callWebCheckout(payload, { timeoutMs = 25_000 } = {}) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return {
      ok: false,
      outcome: 'config_error',
      message: 'La tienda no está conectada al servidor de pedidos.',
    };
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/web-checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        outcome: data?.outcome || (res.status >= 500 ? 'server_error' : 'validation_error'),
        httpStatus: res.status,
        message:
          data?.message ||
          data?.error ||
          `Error al procesar el pedido (HTTP ${res.status}). Intenta nuevamente.`,
      };
    }

    return (
      data ?? {
        ok: false,
        outcome: 'server_error',
        message: 'Respuesta vacía del servidor. Intenta nuevamente.',
      }
    );
  } catch (err) {
    const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return {
      ok: false,
      outcome: 'network_error',
      message: isTimeout
        ? 'La verificación con el banco tardó más de lo esperado. Verifica tu conexión e intenta nuevamente.'
        : 'No pudimos conectar con el servidor de pagos. Revisa tu conexión e intenta de nuevo.',
    };
  }
}

export function fetchCheckoutConfig(items = []) {
  const payloadItems = items.map((item) => ({
    key: item.key,
    variantId: item.variantId || null,
    sku: item.sku || null,
    slug: item.slug || null,
    title: item.fullTitle || item.displayTitle || 'Producto',
    quantity: item.quantity,
  }));

  return callWebCheckout(
    {
      action: 'config',
      ...(payloadItems.length > 0 ? { items: payloadItems } : {}),
    },
    { timeoutMs: 12_000 },
  );
}

export function submitWebCheckout({ items, customer, shipping, payment, note }) {
  return callWebCheckout(
    {
      action: 'submit',
      items: items.map((item) => ({
        key: item.key,
        variantId: item.variantId || null,
        sku: item.sku || null,
        slug: item.slug || null,
        title: item.fullTitle || item.displayTitle || 'Producto',
        quantity: item.quantity,
      })),
      customer,
      shipping,
      payment,
      note: note || '',
    },
    { timeoutMs: 30_000 },
  );
}
