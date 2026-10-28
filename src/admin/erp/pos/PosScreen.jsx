import { useState } from 'react';
import { useErp } from '../context';
import { stockAt } from '../selectors';
import { computeSale, toPayload } from '../discounts';
import { computePayment, defaultChangeMethod } from '../payments';
import { CashOpenForm } from '../CashSections';
import { bs, inCurrency, isToday, money } from '../format';
import PosCart from './PosCart';
import PosCatalog from './PosCatalog';
import PosCheckout from './PosCheckout';
import CustomerPicker from './CustomerPicker';
import HeldSales from './HeldSales';
import { Modal } from './Modal';
import './pos.css';

const HELD_KEY = 'omri-pos-held';

// Caja (punto de venta), dentro del panel con el menú lateral. Dos pasos:
//   venta : a la izquierda la venta actual; a la derecha buscador y catálogo.
//   cobro : resumen a la izquierda; formas de pago, teclado y pagos a la derecha.
export default function PosScreen() {
  const {
    variants,
    stock,
    locations,
    locationMap,
    staff,
    isAdmin,
    user,
    rate,
    rateUpdatedAt,
    saveRate,
    erpSettings,
    paymentMethods,
    methodMap,
    openSessionFor,
    confirmSale,
  } = useErp();

  const cap = isAdmin ? null : Number(erpSettings?.seller_max_discount_pct ?? 0);
  const canDiscount = cap == null || cap > 0;

  const fmt = (usd) => money(usd);
  const alt = (usd) => bs(usd * rate);
  const hasTodayRate = Boolean(rate > 0 && rateUpdatedAt && isToday(rateUpdatedAt));
  const [editingRate, setEditingRate] = useState(false);
  const [rateInput, setRateInput] = useState('');
  const [savingRate, setSavingRate] = useState(false);

  const submitRate = async (e) => {
    e.preventDefault();
    setError('');
    setSavingRate(true);
    const result = await saveRate(rateInput);
    setSavingRate(false);
    if (!result.ok) return setError(result.error);
    setRateInput('');
    setEditingRate(false);
  };

  const [step, setStep] = useState('venta');
  const [sellerId, setSellerId] = useState(user.id);
  const [locationId, setLocationId] = useState(
    user.location_id || locations.find((l) => l.is_active && l.type === 'tienda')?.id || '',
  );
  const [lines, setLines] = useState([]);
  const [globalDiscount, setGlobalDiscount] = useState({ type: 'pct', value: '' });
  const [payments, setPayments] = useState([]);
  const [changeMethodId, setChangeMethodId] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [pickingCustomer, setPickingCustomer] = useState(false);

  const seller = staff.find((s) => s.id === sellerId) ?? user;
  const sellFrom = seller.location_id || locationId;
  const session = sellFrom ? openSessionFor(sellFrom) : null;
  const onHand = (vid) => stockAt(stock, vid, sellFrom);

  const sale = computeSale(
    lines.map((l) => {
      const v = variants.find((x) => x.id === l.variantId);
      return { ...l, v, sku: v.sku, gross: v.price_usd * l.quantity };
    }),
    globalDiscount,
    cap,
  );
  const units = sale.lines.reduce((s, r) => s + r.quantity, 0);

  const resetSale = () => {
    setLines([]);
    setGlobalDiscount({ type: 'pct', value: '' });
    setPayments([]);
    setChangeMethodId(null);
    setCustomer(null);
    setError('');
    setStep('venta');
  };

  // ------------------------------------------------ Ventas en espera
  // Se guardan en este navegador (por usuario) y no apartan stock: al retomar
  // se ajustan las cantidades a lo que haya disponible en ese momento.
  const heldKey = `${HELD_KEY}-${user.id}`;
  const [allHeld, setAllHeld] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(heldKey)) ?? [];
    } catch {
      return [];
    }
  });
  const [showHeld, setShowHeld] = useState(false);
  const held = allHeld.filter((h) => h.locationId === sellFrom);

  const saveHeld = (next) => {
    localStorage.setItem(heldKey, JSON.stringify(next));
    setAllHeld(next);
  };

  const snapshot = () => ({
    id: `h${Date.now()}`,
    createdAt: new Date().toISOString(),
    sellerId,
    locationId: sellFrom,
    lines,
    globalDiscount,
    customer,
    units,
    totalUsd: sale.total,
  });

  const holdSale = () => {
    if (!lines.length) return;
    saveHeld([...allHeld, snapshot()]);
    resetSale();
    setTimeout(() => document.getElementById('pos-search')?.focus(), 0);
  };

  const resumeHeld = (h) => {
    const restored = h.lines
      .filter((l) => variants.some((v) => v.id === l.variantId))
      .map((l) => ({ ...l, quantity: Math.min(l.quantity, onHand(l.variantId)) }))
      .filter((l) => l.quantity > 0);
    const changed = restored.length !== h.lines.length || restored.some((l, i) => l.quantity !== h.lines[i]?.quantity);

    const rest = allHeld.filter((x) => x.id !== h.id);
    saveHeld(lines.length ? [...rest, snapshot()] : rest);

    setLines(restored);
    setGlobalDiscount(h.globalDiscount ?? { type: 'pct', value: '' });
    setCustomer(h.customer ?? null);
    setPayments([]);
    setChangeMethodId(null);
    setStep('venta');
    if (isAdmin && staff.some((s) => s.id === h.sellerId)) setSellerId(h.sellerId);
    setError(changed ? 'Algunas cantidades se ajustaron al stock disponible.' : '');
    setShowHeld(false);
  };

  const discardHeld = (id) => saveHeld(allHeld.filter((h) => h.id !== id));

  // Cambiar de tienda vacía la venta: el stock es otro.
  const changeLocationTo = (next) => {
    if (next !== sellFrom) resetSale();
  };

  const addVariant = (v, quantity = 1) => {
    setError('');
    setLines((prev) => {
      const current = prev.find((l) => l.variantId === v.id)?.quantity ?? 0;
      const next = Math.min(current + quantity, onHand(v.id));
      if (next <= current) return prev;
      return current
        ? prev.map((l) => (l.variantId === v.id ? { ...l, quantity: next } : l))
        : [...prev, { variantId: v.id, quantity: next, discount: { type: 'pct', value: '' } }];
    });
  };

  const goToCheckout = () => {
    if (sale.error) return setError(sale.error);
    if (!session) return setError('Abre la caja para cobrar.');
    setError('');
    setStep('cobro');
  };

  // pending: el monto escrito en el teclado que aún no se añadió (se cobra igual).
  const confirm = async (pending) => {
    const lines = pending ? [...payments, pending] : payments;
    const check = computePayment(sale.total, rate, lines, methodMap);
    const problem = sale.error || (sale.total > 0 ? check.error : null);
    if (problem) return setError(problem);
    const change = check.overUsd > 0 ? methodMap[changeMethodId] ?? defaultChangeMethod(check.lines, paymentMethods) : null;

    setError('');
    setBusy(true);
    const result = await confirmSale({
      locationId: sellFrom,
      channel: 'tienda',
      sellerId,
      discount: toPayload(globalDiscount),
      lines: sale.lines.map((r) => ({ variantId: r.variantId, quantity: r.quantity, discount: toPayload(r.discount) })),
      payments: sale.total > 0 ? check.lines.map((l) => ({ methodId: l.methodId, amount: l.value, reference: l.reference })) : [],
      changeMethodId: change?.id,
      customerId: customer?.id,
    });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    // Se limpia ya: un Enter de más en la ventana de éxito no puede volver a cobrar.
    resetSale();
    setDone({ ...result.sale, customerName: customer?.name });
  };

  const closeDone = () => {
    setDone(null);
    setTimeout(() => document.getElementById('pos-search')?.focus(), 0);
  };

  const saleMeta = (
    <div className="pos-sale-meta">
      {isAdmin && (
        <div className="pos-sale-meta-left">
          <select
            className="pos-select"
            value={sellerId}
            aria-label="Vendedor"
            onChange={(e) => {
              const next = staff.find((s) => s.id === e.target.value);
              changeLocationTo(next?.location_id || locationId);
              setSellerId(e.target.value);
              if (next?.location_id) setLocationId(next.location_id);
            }}
          >
            {staff
              .filter((s) => s.is_active)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.location_id ? ` · ${locationMap[s.location_id]?.name}` : ''}
                </option>
              ))}
          </select>
          {!seller.location_id && (
            <select
              className="pos-select"
              value={locationId}
              aria-label="Ubicación"
              onChange={(e) => {
                changeLocationTo(e.target.value);
                setLocationId(e.target.value);
              }}
            >
              <option value="">Elige la ubicación</option>
              {locations
                .filter((l) => l.is_active)
                .map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
            </select>
          )}
        </div>
      )}
      {hasTodayRate && !editingRate ? (
        <button
          type="button"
          className="pos-rate"
          onClick={() => {
            setRateInput(String(rate).replace('.', ','));
            setEditingRate(true);
          }}
          title="Cambiar tasa del día"
        >
          Tasa del día: {bs(rate)}
        </button>
      ) : (
        <form className="pos-rate-form" onSubmit={submitRate}>
          <input
            type="text"
            inputMode="decimal"
            placeholder="Tasa del día (Bs.)"
            aria-label="Tasa del día en bolívares"
            value={rateInput}
            onChange={(e) => setRateInput(e.target.value)}
          />
          <button type="submit" className="pos-btn pos-btn-sm" disabled={savingRate || !rateInput.trim()}>
            {savingRate ? 'Guardando…' : 'Guardar'}
          </button>
          {hasTodayRate && (
            <button type="button" className="pos-btn pos-btn-sm pos-btn-ghost" onClick={() => setEditingRate(false)}>
              Cancelar
            </button>
          )}
        </form>
      )}
    </div>
  );

  return (
    <div className="pos">
      <div className="pos-body">
        {step === 'venta' ? (
          <div className="pos-sale">
            <PosCart
              sale={sale}
              units={units}
              fmt={fmt}
              alt={alt}
              onHand={onHand}
              canDiscount={canDiscount}
              cap={cap}
              globalDiscount={globalDiscount}
              setGlobalDiscount={setGlobalDiscount}
              setLines={setLines}
              error={error}
              onClearError={() => setError('')}
              onCheckout={goToCheckout}
              disabled={!session}
              customer={customer}
              onPickCustomer={() => setPickingCustomer(true)}
              onClearCustomer={() => setCustomer(null)}
              meta={saleMeta}
              heldCount={held.length}
              onHold={holdSale}
              onShowHeld={() => setShowHeld(true)}
            />
            <PosCatalog
              variants={variants.filter((v) => v.product_active)}
              onHand={onHand}
              lines={lines}
              fmt={fmt}
              alt={alt}
              onAdd={addVariant}
            />
          </div>
        ) : (
          <PosCheckout
            sale={sale}
            units={units}
            seller={seller}
            customer={customer}
            onPickCustomer={() => setPickingCustomer(true)}
            rate={rate}
            fmt={fmt}
            alt={alt}
            payments={payments}
            setPayments={setPayments}
            changeMethodId={changeMethodId}
            setChangeMethodId={setChangeMethodId}
            error={error}
            onClearError={() => setError('')}
            busy={busy}
            onBack={() => {
              setError('');
              setStep('venta');
            }}
            onConfirm={confirm}
          />
        )}

        {sellFrom && !session && (
          <div className="pos-overlay">
            <div className="pos-modal">
              <CashOpenForm key={sellFrom} locationId={sellFrom} />
            </div>
          </div>
        )}
        {!sellFrom && (
          <div className="pos-overlay">
            <div className="pos-modal">
              <strong>Elige la ubicación desde la que vendes</strong>
              <p className="adm-muted">Usa el selector de vendedor o ubicación arriba.</p>
            </div>
          </div>
        )}
      </div>

      {showHeld && (
        <HeldSales
          held={held}
          fmt={fmt}
          alt={alt}
          hasCurrent={lines.length > 0}
          onResume={resumeHeld}
          onDiscard={discardHeld}
          onClose={() => setShowHeld(false)}
        />
      )}

      {pickingCustomer && (
        <CustomerPicker
          current={customer}
          onPick={(c) => {
            setCustomer(c);
            setPickingCustomer(false);
          }}
          onClose={() => setPickingCustomer(false)}
        />
      )}

      {done && (
        <Modal onClose={closeDone} labelledBy="pos-done-title">
          <div className="pos-done">
            <span className="pos-done-icon">✓</span>
            <h2 id="pos-done-title">Venta V-{done.number} registrada</h2>
            <p className="adm-muted">
              {money(done.total_usd)} · {bs(done.total_ves)}
              {done.customerName ? ` · ${done.customerName}` : ''}
            </p>
            {done.change && (
              <div className="pos-done-change">
                <span>Entrega de vuelto</span>
                <strong>{inCurrency(done.change.amount, done.change.currency)}</strong>
                <span>en {methodMap[done.change.method_id]?.name}</span>
              </div>
            )}
            <button type="button" className="pos-btn pos-btn-primary pos-btn-lg" onClick={closeDone} autoFocus>
              Nueva venta
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
