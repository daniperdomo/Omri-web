import { supabase } from '../../lib/supabase';
import { describeError } from '../utils';

// Ventas más recientes que carga el panel (historial y dashboard).
const SALES_LIMIT = 1000;

async function fetchRows(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

async function callRpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) return { ok: false, error: describeError(error) };
  return { ok: true, data };
}

const STAFF_COLUMNS = 'user_id, name, email, role, location_id, is_active';

const toStaff = (row) => ({
  id: row.user_id,
  name: row.name,
  email: row.email,
  role: row.role,
  location_id: row.location_id,
  is_active: row.is_active,
});

// Ficha del usuario con sesión. null si no es parte del personal.
export async function loadMe(userId) {
  const { data, error } = await supabase.from('staff').select(STAFF_COLUMNS).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data ? toStaff(data) : null;
}

// El admin recibe a todo el personal; el vendedor, solo su ficha (RLS).
export async function loadStaff() {
  const rows = await fetchRows(supabase.from('staff').select(STAFF_COLUMNS).order('name'));
  return rows.map(toStaff);
}

// Costo y variante llegan como objeto o lista según cómo PostgREST detecte la relación.
const one = (value) => (Array.isArray(value) ? value[0] : value) ?? null;

function toSale(row) {
  return {
    id: row.id,
    number: row.number,
    placed_at: row.placed_at,
    location_id: row.location_id,
    channel: row.channel,
    seller_id: row.seller_id,
    cash_session_id: row.cash_session_id,
    customer: row.customer ?? null,
    status: row.status,
    exchange_rate_ves: Number(row.exchange_rate_ves),
    subtotal_usd: Number(row.subtotal_usd),
    discount_usd: Number(row.discount_usd),
    total_usd: Number(row.total_usd),
    total_ves: Number(row.total_ves),
    voided_at: row.voided_at,
    void_reason: row.void_reason,
    payments: (row.payments ?? []).map((p) => ({
      method_id: p.method_id,
      kind: p.kind,
      currency: p.currency,
      amount: Number(p.amount),
      amount_usd: Number(p.amount_usd),
      reference: p.reference,
    })),
    items: row.lines.map((l) => {
      // El vendedor no ve variantes de productos desactivados (RLS).
      const variant = one(l.product_variants);
      return {
        sale_line_id: l.id,
        variant_id: l.variant_id,
        product: one(variant?.products)?.title ?? 'Producto desactivado',
        color: variant?.name ?? null,
        sku: variant?.sku ?? '—',
        quantity: l.quantity,
        list_price_usd: Number(l.list_price_usd),
        unit_price_usd: Number(l.unit_price_usd),
        discount_usd: Number(l.discount_usd),
        unit_cost_usd: Number(one(l.cost)?.unit_cost_usd ?? 0),
      };
    }),
  };
}

export async function loadSales() {
  const rows = await fetchRows(
    supabase
      .from('sales')
      .select(
        `id, number, placed_at, location_id, channel, seller_id, cash_session_id, status, exchange_rate_ves,
         customer_id, subtotal_usd, discount_usd, total_usd, total_ves, voided_at, void_reason,
         payments:sale_payments ( method_id, kind, currency, amount, amount_usd, reference ),
         customer:customers ( id, doc_type, doc_number, name, phone ),
         lines:sale_lines ( id, variant_id, quantity, list_price_usd, unit_price_usd, discount_usd,
           cost:sale_line_costs ( unit_cost_usd ),
           product_variants ( sku, name, products ( title ) ) )`,
      )
      .order('placed_at', { ascending: false })
      .limit(SALES_LIMIT),
  );
  return rows.map(toSale);
}

// lines: [{ variantId, quantity, discount }]; discount: { type: 'pct' | 'usd', value } o null.
// payments: [{ methodId, amount, reference }]; changeMethodId: forma de pago del vuelto.
export async function registerSale({ lines, channel, sellerId, locationId, discount, payments, changeMethodId, customerId }) {
  const result = await callRpc('sales_register', {
    p_lines: lines.map((l) => ({
      variant_id: l.variantId,
      quantity: l.quantity,
      discount_type: l.discount?.type ?? null,
      discount_value: l.discount?.value ?? null,
    })),
    p_channel: channel,
    p_seller_id: sellerId || null,
    p_location_id: locationId || null,
    p_discount: discount ?? null,
    p_payments: payments.map((p) => ({ method_id: p.methodId, amount: p.amount, reference: p.reference || null })),
    p_change_method_id: changeMethodId || null,
    p_customer_id: customerId || null,
  });
  return result.ok ? { ok: true, sale: result.data } : result;
}

export const voidSaleRpc = (saleId, reason) => callRpc('sales_void', { p_sale_id: saleId, p_reason: reason });

export const saveStaffRpc = ({ email, name, role, location_id, is_active }) =>
  callRpc('staff_save', {
    p_email: email.trim(),
    p_name: name.trim(),
    p_role: role,
    p_location_id: role === 'vendedor' ? location_id || null : null,
    p_is_active: is_active ?? true,
  });

// Ajustes privados del ERP (database/descuentos.sql).
export async function loadErpSettings() {
  const { data, error } = await supabase.from('erp_settings').select('seller_max_discount_pct, sellers_can_return').maybeSingle();
  if (error) throw error;
  return {
    seller_max_discount_pct: Number(data?.seller_max_discount_pct ?? 0),
    sellers_can_return: Boolean(data?.sellers_can_return),
  };
}

export async function saveErpSettingsRow({ seller_max_discount_pct, sellers_can_return }) {
  const { error } = await supabase.from('erp_settings').update({ seller_max_discount_pct, sellers_can_return }).eq('id', true);
  return error ? { ok: false, error: describeError(error) } : { ok: true };
}

// --------------------------------------------------------------- Formas de pago (database/pagos_caja.sql)
const METHOD_COLUMNS = 'id, name, currency, is_cash, is_credit, requires_reference, sort_order, is_active';

export async function loadPaymentMethods() {
  return fetchRows(supabase.from('payment_methods').select(METHOD_COLUMNS).order('sort_order').order('name'));
}

export async function savePaymentMethodRow({ id, name, currency, is_cash, requires_reference, is_active, sort_order }) {
  const payload = { name: name.trim(), currency, is_cash, requires_reference };
  const { error } = id
    ? await supabase.from('payment_methods').update({ ...payload, is_active }).eq('id', id)
    : await supabase.from('payment_methods').insert({ ...payload, sort_order });
  if (!error) return { ok: true };
  return { ok: false, error: error.code === '23505' ? 'Ya existe una forma de pago con ese nombre.' : describeError(error) };
}

// --------------------------------------------------------------- Caja
const CASH_SESSIONS_LIMIT = 200;

const toAmounts = (rows) => Object.fromEntries((rows ?? []).map((r) => [r.method_id, Number(r.amount)]));

export async function loadCashSessions() {
  const rows = await fetchRows(
    supabase
      .from('cash_sessions')
      .select(
        `id, number, location_id, status, opened_at, opened_by_email, closed_at, closed_by_email, notes,
         openings:cash_session_openings ( method_id, amount ),
         counts:cash_session_counts ( method_id, expected, counted )`,
      )
      .order('opened_at', { ascending: false })
      .limit(CASH_SESSIONS_LIMIT),
  );
  return rows.map((r) => ({
    ...r,
    openings: toAmounts(r.openings),
    counts: (r.counts ?? []).map((c) => ({ method_id: c.method_id, expected: Number(c.expected), counted: Number(c.counted) })),
  }));
}

export async function loadCashMovements(sessionId) {
  return fetchRows(
    supabase
      .from('cash_movements')
      .select('id, method_id, kind, amount, reason, created_by_email, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false }),
  );
}

// Por forma de pago. Para el vendedor, el esperado del efectivo llega en null (conteo a ciegas).
export async function loadCashSummary(sessionId) {
  const { data, error } = await supabase.rpc('cash_session_summary', { p_session_id: sessionId });
  if (error) throw error;
  const num = (v) => (v == null ? null : Number(v));
  return data.map((r) => ({
    method_id: r.method_id,
    opening: num(r.opening) ?? 0,
    sales_in: num(r.sales_in),
    change_out: num(r.change_out),
    refunds_out: num(r.refunds_out),
    movements_in: num(r.movements_in) ?? 0,
    movements_out: num(r.movements_out) ?? 0,
    expected: num(r.expected),
  }));
}

// opening: { [methodId]: amount }
export const openCashRpc = (locationId, opening) =>
  callRpc('cash_open', {
    p_location_id: locationId,
    p_opening: Object.entries(opening).map(([method_id, amount]) => ({ method_id, amount })),
  });

export const cashMovementRpc = ({ sessionId, methodId, kind, amount, reason }) =>
  callRpc('cash_register_movement', {
    p_session_id: sessionId,
    p_method_id: methodId,
    p_kind: kind,
    p_amount: amount,
    p_reason: reason,
  });

// counts: { [methodId]: counted }
export const closeCashRpc = (sessionId, counts, notes) =>
  callRpc('cash_close', {
    p_session_id: sessionId,
    p_counts: Object.entries(counts).map(([method_id, counted]) => ({ method_id, counted })),
    p_notes: notes || null,
  });

// --------------------------------------------------------------- Clientes (database/clientes.sql)
const CUSTOMER_COLUMNS = 'id, doc_type, doc_number, name, phone, email, created_at';

// Para el filtro de PostgREST: solo letras, números y espacios.
const cleanTerm = (text) => text.normalize('NFC').replace(/[^\p{L}\p{N} ]/gu, '').trim();

// Busca por número de documento, nombre o teléfono.
export async function searchCustomers(text, limit = 8) {
  const term = cleanTerm(text);
  let query = supabase.from('customers').select(CUSTOMER_COLUMNS).order('name').limit(limit);
  if (term) {
    const digits = term.replace(/\D/g, '');
    const filters = [`name.ilike.%${term}%`];
    if (digits) filters.push(`doc_number.ilike.%${digits}%`, `phone.ilike.%${digits}%`);
    query = query.or(filters.join(','));
  }
  return fetchRows(query);
}

export async function saveCustomerRpc({ id, doc_type, doc_number, name, phone, email }) {
  const { data, error } = await supabase.rpc('customers_save', {
    p_id: id ?? null,
    p_doc_type: doc_type,
    p_doc_number: doc_number,
    p_name: name,
    p_phone: phone || null,
    p_email: email || null,
  });
  if (error) return { ok: false, error: describeError(error) };
  return { ok: true, customer: data };
}

// --------------------------------------------------------------- Devoluciones (database/devoluciones.sql)
const RETURNS_LIMIT = 500;

export async function loadReturns() {
  const rows = await fetchRows(
    supabase
      .from('sale_returns')
      .select(
        `id, number, sale_id, location_id, reason, notes, total_usd, refund_kind, credit_balance_usd, created_at, created_by_email,
         customer:customers ( id, doc_type, doc_number, name ),
         lines:sale_return_lines ( sale_line_id, variant_id, quantity, unit_refund_usd, restock ),
         refunds:sale_return_refunds ( method_id, currency, amount, reference )`,
      )
      .order('created_at', { ascending: false })
      .limit(RETURNS_LIMIT),
  );
  return rows.map((r) => ({
    ...r,
    total_usd: Number(r.total_usd),
    credit_balance_usd: Number(r.credit_balance_usd),
    lines: r.lines.map((l) => ({ ...l, unit_refund_usd: Number(l.unit_refund_usd) })),
    refunds: r.refunds.map((f) => ({ ...f, amount: Number(f.amount) })),
  }));
}

// lines: [{ saleLineId, quantity, restock }]; refunds: [{ methodId, amount, reference }] (solo 'reintegro').
export async function registerReturnRpc({ saleId, lines, reason, refundKind, refunds, notes }) {
  const { data, error } = await supabase.rpc('sales_return', {
    p_sale_id: saleId,
    p_lines: lines.map((l) => ({ sale_line_id: l.saleLineId, quantity: l.quantity, restock: l.restock })),
    p_reason: reason,
    p_refund_kind: refundKind,
    p_refunds: refundKind === 'reintegro' ? refunds.map((r) => ({ method_id: r.methodId, amount: r.amount, reference: r.reference || null })) : [],
    p_notes: notes || null,
  });
  if (error) return { ok: false, error: describeError(error) };
  return { ok: true, result: data };
}

// Nota de crédito por número ("D-12" o "12"). null si no existe.
export async function findCreditNote(text) {
  const number = Number(String(text).replace(/\D/g, ''));
  if (!number) return null;
  const { data, error } = await supabase
    .from('sale_returns')
    .select('id, number, credit_balance_usd, customer:customers ( name )')
    .eq('number', number)
    .eq('refund_kind', 'credito')
    .maybeSingle();
  if (error) throw error;
  return data ? { ...data, credit_balance_usd: Number(data.credit_balance_usd) } : null;
}
