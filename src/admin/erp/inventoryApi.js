import { supabase } from '../../lib/supabase';
import { describeError } from '../utils';

const PAGE = 1000;
const DOCUMENTS_LIMIT = 100;
const MOVEMENTS_LIMIT = 500;

// La API devuelve como máximo 1000 filas por consulta.
async function fetchAll(makeQuery) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await makeQuery().range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

async function fetchRows(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

// PGRST205 / 42P01: la tabla no existe (falta ejecutar database/inventario.sql).
export const isMissingTable = (error) => error?.code === 'PGRST205' || error?.code === '42P01';

const variantSelect = (extra) => `
  id, sku, name, hex, sort_order${extra},
  product_images ( url, sort_order, is_primary ),
  products!inner ( id, title, price_usd, availability, is_active, sort_order,
    categories!inner ( name, sort_order, brands!inner ( name, sort_order ) ) )
`;

// Sin database/disponibilidad_variantes.sql la columna in_stock no existe.
async function fetchVariants() {
  const query = (extra) => () => supabase.from('product_variants').select(variantSelect(extra)).order('sku');
  try {
    return await fetchAll(query(', in_stock'));
  } catch (error) {
    if (error?.code !== '42703') throw error;
    return fetchAll(query(''));
  }
}

// Foto para el catálogo de la caja: la principal, o la primera.
function coverImage(images = []) {
  const sorted = [...images].sort((a, b) => a.sort_order - b.sort_order);
  return (sorted.find((img) => img.is_primary) ?? sorted[0])?.url ?? null;
}

function toVariant(row, costs) {
  const p = row.products;
  return {
    id: row.id,
    sku: row.sku,
    color: row.name,
    hex: row.hex,
    image: coverImage(row.product_images),
    in_stock: row.in_stock ?? null,
    product_id: p.id,
    product: p.title,
    product_active: p.is_active,
    availability: p.availability,
    category: p.categories.name,
    brand: p.categories.brands.name,
    price_usd: Number(p.price_usd),
    avg_cost_usd: Number(costs[row.id] ?? 0),
    order: [p.categories.brands.sort_order, p.categories.sort_order, p.sort_order, row.sort_order],
  };
}

export async function loadInventory() {
  const [locations, variantRows, levels, costRows, entries, transfers, adjustments, movements, rates] = await Promise.all([
    fetchRows(supabase.from('locations').select('id, name, type, sort_order, is_active').order('sort_order').order('name')),
    fetchVariants(),
    fetchAll(() => supabase.from('stock_levels').select('variant_id, location_id, quantity').order('variant_id').order('location_id')),
    fetchAll(() => supabase.from('variant_costs').select('variant_id, avg_cost_usd').order('variant_id')),
    fetchRows(
      supabase
        .from('stock_entries')
        .select('id, number, created_at, location_id, supplier, cost_currency, exchange_rate_ves, created_by_email, lines:stock_entry_lines ( variant_id, quantity, unit_cost_usd )')
        .order('created_at', { ascending: false })
        .limit(DOCUMENTS_LIMIT),
    ),
    fetchRows(
      supabase
        .from('stock_transfers')
        .select('id, number, created_at, from_location_id, to_location_id, created_by_email, lines:stock_transfer_lines ( variant_id, quantity )')
        .order('created_at', { ascending: false })
        .limit(DOCUMENTS_LIMIT),
    ),
    fetchRows(
      supabase
        .from('stock_adjustments')
        .select('id, number, created_at, location_id, reason, created_by_email, lines:stock_adjustment_lines ( variant_id, previous_qty, new_qty )')
        .order('created_at', { ascending: false })
        .limit(DOCUMENTS_LIMIT),
    ),
    fetchRows(
      supabase
        .from('inventory_movements')
        .select('id, created_at, variant_id, location_id, delta, balance_after, reason, reference, created_by_email')
        .order('id', { ascending: false })
        .limit(MOVEMENTS_LIMIT),
    ),
    fetchRows(supabase.from('exchange_rates').select('rate_ves, effective_at').order('effective_at', { ascending: false }).limit(1)),
  ]);

  const costs = Object.fromEntries(costRows.map((c) => [c.variant_id, c.avg_cost_usd]));
  const stock = {};
  for (const l of levels) (stock[l.variant_id] ??= {})[l.location_id] = l.quantity;

  return {
    locations,
    variants: variantRows.map((row) => toVariant(row, costs)),
    stock,
    entries,
    transfers,
    adjustments,
    movements,
    rate: rates[0] ? Number(rates[0].rate_ves) : null,
    rateUpdatedAt: rates[0]?.effective_at ?? null,
  };
}

async function callRpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) return { ok: false, error: describeError(error) };
  return { ok: true, ...data };
}

export const registerEntry = ({ locationId, supplier, currency, exchangeRate, lines }) =>
  callRpc('inventory_register_entry', {
    p_location_id: locationId,
    p_supplier: supplier || null,
    p_cost_currency: currency,
    p_exchange_rate_ves: currency === 'ves' ? exchangeRate : null,
    p_lines: lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity, unit_cost: l.cost })),
  });

export const registerTransfer = ({ fromId, toId, lines }) =>
  callRpc('inventory_register_transfer', {
    p_from_location_id: fromId,
    p_to_location_id: toId,
    p_lines: lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity })),
  });

export const registerAdjustment = ({ locationId, reason, lines }) =>
  callRpc('inventory_register_adjustment', {
    p_location_id: locationId,
    p_reason: reason,
    p_lines: lines.map((l) => ({ variant_id: l.variantId, counted: l.counted })),
  });

// Unidades totales por producto. null si el módulo de inventario no está instalado.
export async function loadProductStock(productId) {
  try {
    const rows = await fetchAll(() => {
      const query = supabase
        .from('stock_levels')
        .select('quantity, product_variants!inner ( product_id )')
        .order('variant_id')
        .order('location_id');
      return productId ? query.eq('product_variants.product_id', productId) : query;
    });
    const totals = {};
    for (const r of rows) totals[r.product_variants.product_id] = (totals[r.product_variants.product_id] ?? 0) + r.quantity;
    return totals;
  } catch (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
}

export const syncAvailability = () =>
  supabase.rpc('inventory_refresh_availability').then(({ data, error }) =>
    error ? { ok: false, error: describeError(error) } : { ok: true, changed: data },
  );

export async function saveLocationRow({ id, name, type, is_active, sort_order }) {
  const payload = { name: name.trim(), type };
  const { error } = id
    ? await supabase.from('locations').update({ ...payload, is_active }).eq('id', id)
    : await supabase.from('locations').insert({ ...payload, sort_order });
  if (!error) return { ok: true };
  return { ok: false, error: error.code === '23505' ? 'Ya existe una ubicación con ese nombre.' : describeError(error) };
}

export async function saveExchangeRate(rateVes) {
  const value = Number(String(rateVes ?? '').replace(',', '.'));
  if (!(value > 0)) return { ok: false, error: 'Indica una tasa mayor a 0.' };
  const { error } = await supabase.from('exchange_rates').insert({
    rate_ves: Math.round(value * 10000) / 10000,
    source: 'manual',
    effective_at: new Date().toISOString(),
  });
  if (error) return { ok: false, error: describeError(error) };
  return { ok: true };
}
