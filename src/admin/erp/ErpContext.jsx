import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErpContext } from './context';
import { STAFF } from './mockData';
import { describeError } from '../utils';
import {
  isMissingTable,
  loadInventory,
  registerAdjustment,
  registerEntry,
  registerTransfer,
  saveLocationRow,
} from './inventoryApi';

// =============================================================================
// Estado del mini ERP.
//   * Inventario (ubicaciones, existencias, costos, entradas, transferencias,
//     ajustes, movimientos): Supabase. Las reglas viven en database/inventario.sql.
//   * Ventas y usuarios: PROTOTIPO en memoria. Las ventas de prueba validan el
//     stock real pero no lo descuentan.
// =============================================================================

const EMPTY_INVENTORY = {
  locations: [],
  variants: [],
  stock: {},
  entries: [],
  transfers: [],
  adjustments: [],
  movements: [],
  rate: null,
};

let seq = 0;
const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${seq++}`;
const fail = (error) => ({ ok: false, error });

export function ErpProvider({ children }) {
  const [inventory, setInventory] = useState(EMPTY_INVENTORY);
  const [inventoryStatus, setInventoryStatus] = useState('loading'); // loading | ready | missing | error
  const [inventoryError, setInventoryError] = useState('');
  const requestRef = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++requestRef.current;
    try {
      const data = await loadInventory();
      if (request !== requestRef.current) return;
      setInventory(data);
      setInventoryStatus('ready');
      setInventoryError('');
    } catch (error) {
      if (request !== requestRef.current) return;
      setInventoryError(describeError(error));
      setInventoryStatus((current) => (isMissingTable(error) ? 'missing' : current === 'ready' ? current : 'error'));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const [staffState, setStaffState] = useState(STAFF);
  const [sales, setSales] = useState([]);
  const salesRef = useRef(sales);
  salesRef.current = sales;

  // Sesión de prueba: qué usuario está "usando" el panel.
  const [staffId, setStaffId] = useState('u-daniel');
  const [adminScope, setAdminScope] = useState('all');

  const { locations, variants, stock } = inventory;

  const staff = useMemo(() => {
    const stores = locations.filter((l) => l.is_active && l.type === 'tienda');
    const known = new Set(locations.map((l) => l.id));
    let next = 0;
    return staffState.map((s) => {
      if (s.role === 'admin' || known.has(s.location_id)) return s;
      return { ...s, location_id: stores.length ? stores[next++ % stores.length].id : null };
    });
  }, [staffState, locations]);

  const user = staff.find((s) => s.id === staffId) ?? staff[0];
  const isAdmin = user.role === 'admin';
  // Ubicación con la que trabaja la pantalla: el vendedor queda fijo en su tienda.
  const scope = isAdmin ? adminScope : user.location_id ?? 'all';
  const rate = inventory.rate ?? 0;

  const variantMap = useMemo(() => Object.fromEntries(variants.map((v) => [v.id, v])), [variants]);
  const locationMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l])), [locations]);
  const staffMap = useMemo(() => Object.fromEntries(staff.map((s) => [s.id, s])), [staff]);

  // --------------------------------------------------------------- Inventario
  const afterWrite = useCallback(
    async (request) => {
      const result = await request;
      if (result.ok) await refresh();
      return result;
    },
    [refresh],
  );

  const addEntry = useCallback((args) => afterWrite(registerEntry(args)), [afterWrite]);
  const addTransfer = useCallback((args) => afterWrite(registerTransfer(args)), [afterWrite]);
  const addAdjustment = useCallback((args) => afterWrite(registerAdjustment(args)), [afterWrite]);

  const saveLocation = useCallback(
    (loc) => {
      if (!loc.name?.trim()) return Promise.resolve(fail('El nombre es obligatorio.'));
      const sort_order = locations.reduce((max, l) => Math.max(max, l.sort_order), 0) + 1;
      return afterWrite(saveLocationRow({ ...loc, sort_order }));
    },
    [afterWrite, locations],
  );

  // --------------------------------------------------------------- Ventas (prueba)
  const confirmSale = useCallback(
    ({ locationId, channel, sellerId, lines }) => {
      if (!locationId) return fail('Elige la ubicación desde la que se vende.');
      if (!lines.length) return fail('Agrega al menos un producto.');
      for (const l of lines) {
        const v = variantMap[l.variantId];
        const available = stock[l.variantId]?.[locationId] ?? 0;
        if (!(l.quantity > 0)) return fail(`Cantidad inválida para ${v.sku}.`);
        if (!(l.price > 0)) return fail(`El precio de ${v.sku} debe ser mayor que 0.`);
        if (l.quantity > available) return fail(`No hay stock suficiente de ${v.sku} (quedan ${available}).`);
      }
      const number = salesRef.current.reduce((max, s) => Math.max(max, s.number), 1000) + 1;
      const items = lines.map((l) => {
        const v = variantMap[l.variantId];
        return {
          variant_id: v.id,
          product: v.product,
          color: v.color,
          sku: v.sku,
          quantity: l.quantity,
          list_price_usd: v.price_usd,
          unit_price_usd: l.price,
          unit_cost_usd: v.avg_cost_usd,
        };
      });
      const total = items.reduce((sum, i) => sum + i.unit_price_usd * i.quantity, 0);
      const sale = {
        id: uid('s'),
        number,
        placed_at: new Date().toISOString(),
        location_id: locationId,
        channel,
        seller_id: sellerId || staffId,
        status: 'confirmada',
        exchange_rate_ves: rate,
        total_usd: total,
        total_ves: total * rate,
        items,
      };
      salesRef.current = [sale, ...salesRef.current];
      setSales(salesRef.current);
      return { ok: true, sale };
    },
    [variantMap, stock, staffId, rate],
  );

  const voidSale = useCallback((saleId, reason) => {
    const sale = salesRef.current.find((x) => x.id === saleId);
    if (!sale || sale.status === 'anulada') return fail('La venta ya está anulada.');
    const voidedAt = new Date().toISOString();
    salesRef.current = salesRef.current.map((x) =>
      x.id === saleId ? { ...x, status: 'anulada', voided_at: voidedAt, void_reason: reason } : x,
    );
    setSales(salesRef.current);
    return { ok: true };
  }, []);

  // --------------------------------------------------------------- Usuarios (prueba)
  const saveStaff = useCallback((member) => {
    if (!member.name?.trim() || !member.email?.trim()) return fail('Nombre y correo son obligatorios.');
    if (member.role === 'vendedor' && !member.location_id) return fail('Un vendedor debe tener una tienda asignada.');
    const clean = { ...member, location_id: member.role === 'admin' ? null : member.location_id };
    setStaffState((prev) =>
      member.id ? prev.map((x) => (x.id === member.id ? { ...x, ...clean } : x)) : [...prev, { ...clean, id: uid('u'), is_active: true }],
    );
    return { ok: true };
  }, []);

  const value = {
    ...inventory,
    inventoryStatus,
    inventoryError,
    refreshInventory: refresh,
    rate,
    staff,
    sales,
    user,
    isAdmin,
    scope,
    setScope: setAdminScope,
    setStaffId,
    variantMap,
    locationMap,
    staffMap,
    confirmSale,
    voidSale,
    addEntry,
    addTransfer,
    addAdjustment,
    saveLocation,
    saveStaff,
  };

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}
