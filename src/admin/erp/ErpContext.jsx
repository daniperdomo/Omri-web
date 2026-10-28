import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErpContext } from './context';
import { describeError } from '../utils';
import {
  isMissingTable,
  loadInventory,
  registerAdjustment,
  registerEntry,
  registerTransfer,
  saveExchangeRate,
  saveLocationRow,
} from './inventoryApi';
import {
  cashMovementRpc,
  closeCashRpc,
  loadCashSessions,
  loadErpSettings,
  loadPaymentMethods,
  loadReturns,
  loadSales,
  loadStaff,
  openCashRpc,
  registerReturnRpc,
  registerSale,
  saveErpSettingsRow,
  savePaymentMethodRow,
  saveStaffRpc,
  voidSaleRpc,
} from './salesApi';

// =============================================================================
// Estado del mini ERP.
//   * Inventario (ubicaciones, existencias, costos, entradas, transferencias,
//     ajustes, movimientos): Supabase. Las reglas viven en database/inventario.sql.
//   * Ventas, usuarios, pagos y caja: Supabase. Las reglas viven en
//     database/ventas.sql, descuentos.sql y pagos_caja.sql.
//   * me: ficha del usuario con sesión (tabla staff). La base decide qué ve
//     cada rol; el panel solo oculta lo que no le corresponde.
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
  rateUpdatedAt: null,
};

const fail = (error) => ({ ok: false, error });

export function ErpProvider({ me, children }) {
  const [inventory, setInventory] = useState(EMPTY_INVENTORY);
  const [inventoryStatus, setInventoryStatus] = useState('loading'); // loading | ready | missing | error
  const [inventoryError, setInventoryError] = useState('');
  const [sales, setSales] = useState([]);
  const [staff, setStaff] = useState([me]);
  const [erpSettings, setErpSettings] = useState(null);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [cashSessions, setCashSessions] = useState([]);
  const [returns, setReturns] = useState([]);
  const requestRef = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++requestRef.current;
    try {
      const [data, nextSales, nextStaff, nextSettings, nextMethods, nextSessions, nextReturns] = await Promise.all([
        loadInventory(),
        loadSales(),
        loadStaff(),
        loadErpSettings(),
        loadPaymentMethods(),
        loadCashSessions(),
        loadReturns(),
      ]);
      setReturns(nextReturns);
      if (request !== requestRef.current) return;
      setPaymentMethods(nextMethods);
      setCashSessions(nextSessions);
      setErpSettings(nextSettings);
      setInventory(data);
      setSales(nextSales);
      setStaff(nextStaff);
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

  const { locations, variants } = inventory;
  const isAdmin = me.role === 'admin';
  const user = me;
  const [adminScope, setAdminScope] = useState('all');
  // Ubicación con la que trabaja la pantalla: el vendedor queda fijo en su tienda.
  const scope = isAdmin ? adminScope : me.location_id ?? 'all';
  const rate = inventory.rate ?? 0;

  const variantMap = useMemo(() => Object.fromEntries(variants.map((v) => [v.id, v])), [variants]);
  const locationMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l])), [locations]);
  const staffMap = useMemo(() => Object.fromEntries(staff.map((s) => [s.id, s])), [staff]);
  const methodMap = useMemo(() => Object.fromEntries(paymentMethods.map((m) => [m.id, m])), [paymentMethods]);
  const openSessionFor = useCallback(
    (locationId) => cashSessions.find((c) => c.status === 'abierta' && c.location_id === locationId) ?? null,
    [cashSessions],
  );

  // --------------------------------------------------------------- Escrituras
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
  const saveRate = useCallback((rateVes) => afterWrite(saveExchangeRate(rateVes)), [afterWrite]);

  const saveLocation = useCallback(
    (loc) => {
      if (!loc.name?.trim()) return Promise.resolve(fail('El nombre es obligatorio.'));
      const sort_order = locations.reduce((max, l) => Math.max(max, l.sort_order), 0) + 1;
      return afterWrite(saveLocationRow({ ...loc, sort_order }));
    },
    [afterWrite, locations],
  );

  // Las reglas (stock, precio, tienda del vendedor) las valida la base: database/ventas.sql.
  const confirmSale = useCallback(
    (args) => (args.lines.length ? afterWrite(registerSale(args)) : Promise.resolve(fail('Agrega al menos un producto.'))),
    [afterWrite],
  );

  const voidSale = useCallback((saleId, reason) => afterWrite(voidSaleRpc(saleId, reason)), [afterWrite]);

  const saveStaff = useCallback(
    (member) => {
      if (!member.name?.trim() || !member.email?.trim()) return Promise.resolve(fail('Nombre y correo son obligatorios.'));
      if (member.role === 'vendedor' && !member.location_id) {
        return Promise.resolve(fail('Un vendedor debe tener una tienda asignada.'));
      }
      return afterWrite(saveStaffRpc(member));
    },
    [afterWrite],
  );

  const saveErpSettings = useCallback(
    (settings) => {
      const pct = Number(String(settings.seller_max_discount_pct).replace(',', '.'));
      if (!(pct >= 0 && pct <= 100)) return Promise.resolve(fail('El descuento máximo debe estar entre 0 y 100 %.'));
      return afterWrite(saveErpSettingsRow({ seller_max_discount_pct: pct, sellers_can_return: Boolean(settings.sellers_can_return) }));
    },
    [afterWrite],
  );

  const savePaymentMethod = useCallback(
    (method) => {
      if (!method.name?.trim()) return Promise.resolve(fail('El nombre es obligatorio.'));
      const sort_order = paymentMethods.reduce((max, m) => Math.max(max, m.sort_order), 0) + 1;
      return afterWrite(savePaymentMethodRow({ ...method, sort_order }));
    },
    [afterWrite, paymentMethods],
  );

  const openCash = useCallback((locationId, opening) => afterWrite(openCashRpc(locationId, opening)), [afterWrite]);
  const closeCash = useCallback((sessionId, counts, notes) => afterWrite(closeCashRpc(sessionId, counts, notes)), [afterWrite]);
  const addCashMovement = useCallback((args) => afterWrite(cashMovementRpc(args)), [afterWrite]);
  const registerReturn = useCallback((args) => afterWrite(registerReturnRpc(args)), [afterWrite]);

  // Unidades ya devueltas por línea de venta.
  const returnedByLine = useMemo(() => {
    const out = {};
    for (const r of returns) for (const l of r.lines) out[l.sale_line_id] = (out[l.sale_line_id] ?? 0) + l.quantity;
    return out;
  }, [returns]);
  const canReturn = isAdmin || Boolean(erpSettings?.sellers_can_return);

  const value = {
    ...inventory,
    inventoryStatus,
    inventoryError,
    refreshInventory: refresh,
    rate,
    rateUpdatedAt: inventory.rateUpdatedAt,
    saveRate,
    staff,
    sales,
    user,
    isAdmin,
    scope,
    setScope: setAdminScope,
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
    erpSettings,
    saveErpSettings,
    paymentMethods,
    methodMap,
    savePaymentMethod,
    cashSessions,
    openSessionFor,
    openCash,
    closeCash,
    addCashMovement,
    returns,
    returnedByLine,
    registerReturn,
    canReturn,
  };

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}
