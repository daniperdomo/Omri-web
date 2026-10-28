import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Delete, Trash2 } from 'lucide-react';
import { useErp } from '../context';
import { Alert } from '../../ui';
import { PENDING_CREDIT_KEY, computePayment, defaultChangeMethod, fromUsd, toNumber } from '../payments';
import { findCreditNote } from '../salesApi';
import { formatDoc, inCurrency } from '../format';

let seq = 0;
const newKey = () => `p${++seq}`;
const toText = (n) => (n > 0 ? n.toFixed(2).replace('.', ',') : '');
const symbol = (currency) => (currency === 'ves' ? 'Bs' : '$');
// Lo escrito en el teclado con separador de miles: 10332,5 → 10.332,5
const grouped = (text) => {
  const [int, dec] = text.split(',');
  const withDots = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return dec === undefined ? withDots : `${withDots},${dec}`;
};

// Cobro: se elige la forma de pago, se escribe el monto (teclado en pantalla o
// físico) y se añade. Al elegir una forma de pago el monto se propone con el
// saldo; si cubre todo, basta con «Confirmar cobro».
export default function PosCheckout({
  sale,
  units,
  seller,
  customer,
  onPickCustomer,
  rate,
  fmt,
  alt,
  payments,
  setPayments,
  changeMethodId,
  setChangeMethodId,
  error,
  onClearError,
  busy,
  onBack,
  onConfirm,
}) {
  const { paymentMethods, methodMap } = useErp();
  const active = paymentMethods.filter((m) => m.is_active);
  const cashMethods = active.filter((m) => m.is_cash);

  const added = computePayment(sale.total, rate, payments, methodMap);
  const [methodId, setMethodId] = useState(null);
  // fresh: el monto es la propuesta (el saldo); la primera tecla lo reemplaza.
  const [entry, setEntry] = useState({ text: '', fresh: false });
  const amount = entry.text;
  const [reference, setReference] = useState('');
  const [localError, setLocalError] = useState('');
  const [credit, setCredit] = useState(null); // nota de crédito consultada: { note, available } | { error }
  const refInput = useRef(null);

  const method = methodMap[methodId];
  const noteDigits = (text) => String(text ?? '').replace(/\D/g, '');

  const select = (m, missingUsd = added.missingUsd) => {
    setMethodId(m.id);
    // La nota de crédito espera el número para saber el saldo.
    setEntry(m.is_credit ? { text: '', fresh: false } : { text: toText(fromUsd(missingUsd, m.currency, rate)), fresh: true });
    setReference('');
    setCredit(null);
    setLocalError('');
    if (m.requires_reference) setTimeout(() => refInput.current?.focus(), 0);
  };

  // Al entrar se propone la primera forma de pago con el total, o la nota de
  // crédito que dejó una devolución («Usar ahora en una venta»).
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const pendingCredit = sessionStorage.getItem(PENDING_CREDIT_KEY);
    const creditMethod = active.find((m) => m.is_credit);
    if (pendingCredit && creditMethod) {
      sessionStorage.removeItem(PENDING_CREDIT_KEY);
      select(creditMethod);
      setReference(pendingCredit);
    } else {
      const first = active.find((m) => !m.is_credit);
      if (first) select(first);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Saldo de la nota de crédito escrita, menos lo que ya se usó de ella en esta venta.
  useEffect(() => {
    if (!method?.is_credit || !noteDigits(reference)) {
      setCredit(null);
      return undefined;
    }
    let cancelled = false;
    const id = setTimeout(async () => {
      try {
        const note = await findCreditNote(reference);
        if (cancelled) return;
        if (!note) return setCredit({ error: `La nota ${reference.trim()} no existe.` });
        const used = payments
          .filter((p) => methodMap[p.methodId]?.is_credit && noteDigits(p.reference) === String(note.number))
          .reduce((s, p) => s + toNumber(p.amount), 0);
        const available = Math.max(0, Math.round((note.credit_balance_usd - used) * 100) / 100);
        setCredit({ note, available });
        if (available > 0) setEntry({ text: toText(Math.min(available, added.missingUsd)), fresh: true });
      } catch (err) {
        if (!cancelled) setCredit({ error: err.message });
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [methodId, reference]);

  const pending = method && toNumber(amount) > 0 ? { key: 'pending', methodId: method.id, amount, reference } : null;
  const preview = computePayment(sale.total, rate, pending ? [...payments, pending] : payments, methodMap);
  const changeMethod = preview.overUsd > 0 ? methodMap[changeMethodId] ?? defaultChangeMethod(preview.lines, paymentMethods) : null;
  const canConfirm = !busy && (sale.total <= 0 || preview.missingUsd <= 0);

  const press = (key) => {
    setLocalError('');
    setEntry((prev) => {
      const base = prev.fresh ? '' : prev.text;
      let text;
      if (key === 'back') text = base.slice(0, -1);
      else if (key === ',') text = base.includes(',') ? base : `${base || '0'},`;
      else if (/,\d{2}$/.test(base)) text = base; // máximo 2 decimales
      else text = base === '0' ? key : base + key;
      return { text, fresh: false };
    });
  };

  const addPayment = () => {
    if (!method) return;
    if (!(toNumber(amount) > 0)) return setLocalError('Escribe el monto.');
    if (method.requires_reference && !reference.trim()) {
      refInput.current?.focus();
      return setLocalError(method.is_credit ? 'Escribe el número de la nota de crédito.' : `Indica la referencia de «${method.name}».`);
    }
    if (method.is_credit) {
      if (!credit?.note) return setLocalError(credit?.error ?? 'Espera a que se consulte el saldo de la nota.');
      if (toNumber(amount) > credit.available + 0.001) return setLocalError(`La nota D-${credit.note.number} solo tiene ${inCurrency(credit.available, 'usd')} disponibles.`);
    }
    const next = [...payments, { key: newKey(), methodId: method.id, amount, reference: reference.trim() }];
    setPayments(next);
    setLocalError('');
    const missing = computePayment(sale.total, rate, next, methodMap).missingUsd;
    // Si todavía falta, queda la misma forma de pago con el nuevo saldo.
    if (missing > 0) select(method, missing);
    else {
      setEntry({ text: '', fresh: false });
      setReference('');
    }
  };

  const confirm = () => onConfirm(pending ? { ...pending, key: newKey() } : null);

  // Teclado físico: números, coma, borrar, Enter (añadir o confirmar), Escape (volver).
  const handlers = useRef({});
  handlers.current = { press, addPayment, confirm, canConfirm, onBack };
  useEffect(() => {
    const onKey = (e) => {
      const h = handlers.current;
      // Con una ventana abierta (p. ej. el cliente), el teclado es de la ventana.
      if (document.querySelector('.pos-overlay.is-fixed')) return;
      if (e.target.closest?.('input, select, textarea') && e.key !== 'Enter') return;
      if (/^\d$/.test(e.key)) h.press(e.key);
      else if (e.key === ',' || e.key === '.') h.press(',');
      else if (e.key === 'Backspace') h.press('back');
      else if (e.key === 'Escape') h.onBack();
      else if (e.key === 'Enter') {
        e.preventDefault();
        if (h.canConfirm) h.confirm();
        else h.addPayment();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="pos-checkout">
      <aside className="pos-summary" aria-label="Resumen">
        <header>
          <h2>Resumen</h2>
          <span className="adm-muted adm-small">
            {units} art. · {seller.name}
          </span>
          <button type="button" className="pos-summary-customer" onClick={onPickCustomer}>
            <span>Cliente</span>
            <strong>{customer ? customer.name : 'Consumidor final'}</strong>
            {customer && <small>{formatDoc(customer)}</small>}
          </button>
        </header>
        <ul className="pos-summary-list">
          {sale.lines.map((r) => (
            <li key={r.variantId}>
              <span>
                {r.quantity}× {r.v.product}
                {r.v.color && <small> · {r.v.color}</small>}
              </span>
              <strong>{fmt(r.net)}</strong>
            </li>
          ))}
        </ul>
        <footer>
          <dl>
            <div>
              <dt>Subtotal</dt>
              <dd>{fmt(sale.gross)}</dd>
            </div>
            {sale.totalDiscount > 0 && (
              <div>
                <dt>Descuentos</dt>
                <dd className="erp-discount-off">−{fmt(sale.totalDiscount)}</dd>
              </div>
            )}
          </dl>
          <div className="pos-grand">
            <span>A cobrar</span>
            <strong>{fmt(sale.total)}</strong>
            <small>{alt(sale.total)}</small>
          </div>
        </footer>
      </aside>

      <section className="pos-pay" aria-label="Cobro">
        <header className="pos-pay-head">
          <h2>Cobro</h2>
          <span className="adm-muted">Vendedor: {seller.name} · añade pagos hasta cubrir el saldo</span>
        </header>

        <div className="pos-pay-scroll">
          <div className="pos-pay-cards">
            <div className="pos-stat">
              <span>Pagado</span>
              <strong>{fmt(added.receivedUsd)}</strong>
            </div>
            <div className={`pos-stat ${added.missingUsd > 0 ? 'is-due' : ''}`}>
              <span>Saldo por cobrar</span>
              <strong>{fmt(added.missingUsd)}</strong>
            </div>
            <div className={`pos-stat ${preview.overUsd > 0 ? 'is-change' : ''}`}>
              <span>Vuelto</span>
              <strong>
                {changeMethod
                  ? inCurrency(fromUsd(preview.overUsd, changeMethod.currency, rate), changeMethod.currency)
                  : fmt(0)}
              </strong>
              {changeMethod && (
                <select value={changeMethod.id} onChange={(e) => setChangeMethodId(e.target.value)} aria-label="Forma de pago del vuelto">
                  {cashMethods.map((m) => (
                    <option key={m.id} value={m.id}>en {m.name}</option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {sale.total > 0 ? (
            <div className="pos-pay-entry">
              <div className="pos-pay-left">
                <div className="pos-methods" role="radiogroup" aria-label="Forma de pago">
                  {active.map((m) => (
                    <button key={m.id} type="button" role="radio" aria-checked={methodId === m.id} className={methodId === m.id ? 'is-active' : ''} onClick={() => select(m)}>
                      {m.name}
                    </button>
                  ))}
                </div>

                <div className="pos-amount">
                  <span className="pos-amount-label">Monto{method ? ` en ${method.name}` : ''}</span>
                  <strong className={entry.fresh ? 'is-fresh' : ''}>
                    {symbol(method?.currency)} {amount ? grouped(amount) : '0,00'}
                  </strong>
                  {method?.currency === 'ves' && toNumber(amount) > 0 && <span className="adm-muted">≈ {inCurrency(toNumber(amount) / rate, 'usd')}</span>}
                </div>

                {method?.requires_reference && (
                  <input
                    ref={refInput}
                    type="text"
                    className="pos-ref"
                    placeholder={method.is_credit ? 'Número de la nota de crédito (ej. D-12)' : `Referencia de ${method.name}`}
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                  />
                )}
                {method?.is_credit && credit && (
                  <p className={credit.error ? 'pos-error-line' : 'pos-credit-info'}>
                    {credit.error ??
                      `Nota D-${credit.note.number}${credit.note.customer ? ` · ${credit.note.customer.name}` : ''} · disponible ${inCurrency(credit.available, 'usd')}`}
                  </p>
                )}

                <div className="pos-amount-actions">
                  <button type="button" className="pos-btn" onClick={() => method && select(method)} disabled={!method || added.missingUsd <= 0}>
                    Cubrir saldo
                  </button>
                  <button type="button" className="pos-btn pos-btn-dark" onClick={addPayment} disabled={!method || !(toNumber(amount) > 0)}>
                    Añadir pago
                  </button>
                </div>
                {localError && <p className="pos-error-line">{localError}</p>}
              </div>

              <div className="pos-keypad" aria-label="Teclado numérico">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'back'].map((k) => (
                  <button key={k} type="button" onClick={() => press(k)} aria-label={k === 'back' ? 'Borrar' : k}>
                    {k === 'back' ? <Delete size={20} /> : k}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="adm-muted">Esta venta no tiene monto a cobrar.</p>
          )}

          {payments.length > 0 && (
            <div className="pos-added">
              <span className="pos-section-label">Pagos añadidos</span>
              <ul>
                {added.lines.map((l) => (
                  <li key={l.key}>
                    <span>
                      <strong>{l.method.name}</strong>
                      {l.reference && <small> · ref. {l.reference}</small>}
                    </span>
                    <span className="pos-added-amount">
                      {inCurrency(l.value, l.method.currency)}
                      {l.method.currency === 'ves' && <small>≈ {inCurrency(l.usd, 'usd')}</small>}
                    </span>
                    <button type="button" className="pos-icon-btn" onClick={() => setPayments(payments.filter((p) => p.key !== l.key))} aria-label={`Quitar pago ${l.method.name}`}>
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <footer className="pos-pay-foot">
          <Alert onClose={onClearError}>{error}</Alert>
          <div className="pos-actions">
            <button type="button" className="pos-btn pos-btn-ghost" onClick={onBack}>
              <ArrowLeft size={16} /> Volver
            </button>
            <button type="button" id="pos-confirm" className="pos-btn pos-btn-primary pos-btn-lg" onClick={confirm} disabled={!canConfirm}>
              {busy ? 'Registrando…' : `Confirmar cobro · ${fmt(sale.total)}`}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
