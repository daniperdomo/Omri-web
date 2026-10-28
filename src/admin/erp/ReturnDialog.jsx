import { useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { Alert } from '../ui';
import { useErp } from './context';
import { Modal } from './pos/Modal';
import { PENDING_CREDIT_KEY, fromUsd, toNumber, toUsd } from './payments';
import { RETURN_REASONS, formatDoc, inCurrency, money } from './format';
import './pos/pos.css';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
let seq = 0;

// Lo que el cliente pagó por unidad (misma regla que sales_return en devoluciones.sql).
function unitRefund(sale, item) {
  const net = item.unit_price_usd * item.quantity - item.discount_usd;
  if (!(sale.subtotal_usd > 0)) return 0;
  return (net - (sale.discount_usd * net) / sale.subtotal_usd) / item.quantity;
}

// Devolución parcial o total de una venta: dinero de la caja o nota de crédito.
export default function ReturnDialog({ sale, onClose }) {
  const { returnedByLine, paymentMethods, methodMap, locationMap, openSessionFor, registerReturn } = useErp();
  const session = openSessionFor(sale.location_id);
  const methods = paymentMethods.filter((m) => m.is_active && !m.is_credit);

  const [qty, setQty] = useState(() => Object.fromEntries(sale.items.map((i) => [i.sale_line_id, 0])));
  const [restock, setRestock] = useState(() => Object.fromEntries(sale.items.map((i) => [i.sale_line_id, true])));
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [kind, setKind] = useState('credito');
  const [refunds, setRefunds] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  const left = (i) => i.quantity - (returnedByLine[i.sale_line_id] ?? 0);
  const total = round2(sale.items.reduce((s, i) => s + unitRefund(sale, i) * (qty[i.sale_line_id] ?? 0), 0));
  const units = Object.values(qty).reduce((a, b) => a + b, 0);
  const rate = sale.exchange_rate_ves;

  const refundedUsd = refunds.reduce((s, r) => s + toUsd(toNumber(r.amount) || 0, methodMap[r.methodId]?.currency, rate), 0);
  const missing = round2(total - refundedUsd);

  const addRefund = (m) =>
    setRefunds((prev) => [...prev, { key: ++seq, methodId: m.id, amount: missing > 0 ? String(fromUsd(missing, m.currency, rate)) : '', reference: '' }]);
  const updateRefund = (key, patch) => setRefunds((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const submit = async () => {
    if (units === 0) return setError('Elige al menos un producto a devolver.');
    if (!reason) return setError('Indica el motivo de la devolución.');
    if (kind === 'reintegro' && Math.abs(missing) > 0.01) return setError(`El reintegro debe sumar ${money(total)}.`);
    setBusy(true);
    const result = await registerReturn({
      saleId: sale.id,
      lines: sale.items.filter((i) => qty[i.sale_line_id] > 0).map((i) => ({ saleLineId: i.sale_line_id, quantity: qty[i.sale_line_id], restock: restock[i.sale_line_id] })),
      reason,
      refundKind: kind,
      refunds: refunds.map((r) => ({ methodId: r.methodId, amount: toNumber(r.amount), reference: r.reference })),
      notes,
    });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setDone({ ...result.result, refunds });
  };

  if (done) {
    return (
      <Modal onClose={onClose} labelledBy="return-done-title">
        <div className="pos-done">
          <span className="pos-done-icon">✓</span>
          <h2 id="return-done-title">Devolución D-{done.number} registrada</h2>
          {done.refund_kind === 'credito' ? (
            <div className="pos-done-change is-credit">
              <span>Nota de crédito</span>
              <strong>D-{done.number} · {money(done.total_usd)}</strong>
              <span>Se usa como forma de pago «Nota de crédito» en la caja.</span>
            </div>
          ) : (
            <div className="pos-done-change">
              <span>Entrega al cliente</span>
              {done.refunds.map((r) => (
                <strong key={r.key}>
                  {inCurrency(toNumber(r.amount), methodMap[r.methodId]?.currency)} <small>en {methodMap[r.methodId]?.name}</small>
                </strong>
              ))}
            </div>
          )}
          {done.refund_kind === 'credito' && (
            <button
              type="button"
              className="pos-btn pos-btn-primary pos-btn-lg"
              onClick={() => {
                sessionStorage.setItem(PENDING_CREDIT_KEY, `D-${done.number}`);
                window.location.hash = 'nueva-venta';
              }}
              autoFocus
            >
              Usar ahora en una venta (cambio)
            </button>
          )}
          <button type="button" className="pos-btn pos-btn-lg" onClick={onClose}>
            Listo
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal onClose={onClose} labelledBy="return-title">
      <div className="erp-return">
        <header>
          <h2 id="return-title">Devolución de V-{sale.number}</h2>
          <p className="adm-muted">
            {locationMap[sale.location_id]?.name}
            {sale.customer ? ` · ${sale.customer.name} (${formatDoc(sale.customer)})` : ' · Consumidor final'}
          </p>
        </header>

        {!session && (
          <Alert>La caja de {locationMap[sale.location_id]?.name} está cerrada. Ábrela en Ventas › Caja para registrar la devolución.</Alert>
        )}

        <table className="erp-return-lines">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="erp-num">Pagado c/u</th>
              <th>Devolver</th>
              <th>¿Vuelve al inventario?</th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((i) => {
              const max = left(i);
              const q = qty[i.sale_line_id] ?? 0;
              return (
                <tr key={i.sale_line_id} className={max === 0 ? 'is-done' : ''}>
                  <td>
                    <strong>{i.product}</strong>
                    <span>
                      {i.sku} · vendidas {i.quantity}
                      {max < i.quantity && ` · ya devueltas ${i.quantity - max}`}
                    </span>
                  </td>
                  <td className="erp-num">{money(unitRefund(sale, i))}</td>
                  <td>
                    {max === 0 ? (
                      <span className="adm-muted">Devuelto</span>
                    ) : (
                      <div className="pos-stepper">
                        <button type="button" onClick={() => setQty({ ...qty, [i.sale_line_id]: Math.max(0, q - 1) })} disabled={q === 0} aria-label="Restar">
                          <Minus size={15} />
                        </button>
                        <span>{q}</span>
                        <button type="button" onClick={() => setQty({ ...qty, [i.sale_line_id]: Math.min(max, q + 1) })} disabled={q >= max} aria-label="Sumar">
                          <Plus size={15} />
                        </button>
                      </div>
                    )}
                  </td>
                  <td>
                    <label className="erp-return-check">
                      <input type="checkbox" checked={restock[i.sale_line_id]} onChange={(e) => setRestock({ ...restock, [i.sale_line_id]: e.target.checked })} disabled={q === 0} />
                      {restock[i.sale_line_id] ? 'Sí, al stock' : 'No (dañado)'}
                    </label>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="erp-return-block">
          <span className="pos-section-label">Motivo</span>
          <div className="pos-chips is-wrap">
            {RETURN_REASONS.map((r) => (
              <button key={r.value} type="button" className={reason === r.value ? 'is-active' : ''} onClick={() => setReason(r.value)}>
                {r.label}
              </button>
            ))}
          </div>
          <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Detalle (opcional): qué falla, por qué producto lo cambia…" />
        </div>

        <div className="erp-return-block">
          <span className="pos-section-label">Reintegro</span>
          <div className="pos-toggle is-block" role="radiogroup">
            <button type="button" role="radio" aria-checked={kind === 'credito'} className={kind === 'credito' ? 'is-active' : ''} onClick={() => setKind('credito')}>
              Nota de crédito (cambio)
            </button>
            <button type="button" role="radio" aria-checked={kind === 'reintegro'} className={kind === 'reintegro' ? 'is-active' : ''} onClick={() => setKind('reintegro')}>
              Devolver el dinero
            </button>
          </div>
          {kind === 'credito' ? (
            <p className="adm-muted adm-small">El monto queda a favor del cliente y se usa en la caja, ahora o en otra compra.</p>
          ) : (
            <>
              <div className="pos-methods is-compact">
                {methods.map((m) => (
                  <button key={m.id} type="button" onClick={() => addRefund(m)} disabled={total === 0}>
                    {m.name}
                  </button>
                ))}
              </div>
              {refunds.map((r) => {
                const m = methodMap[r.methodId];
                return (
                  <div key={r.key} className="erp-return-refund">
                    <strong>{m?.name}</strong>
                    <label className="erp-money-input">
                      <span>{m?.currency === 'ves' ? 'Bs' : '$'}</span>
                      <input type="text" inputMode="decimal" value={r.amount} onChange={(e) => updateRefund(r.key, { amount: e.target.value })} aria-label={`Monto en ${m?.name}`} />
                    </label>
                    {m?.requires_reference && (
                      <input type="text" value={r.reference} onChange={(e) => updateRefund(r.key, { reference: e.target.value })} placeholder="Referencia" />
                    )}
                    <button type="button" className="pos-icon-btn" onClick={() => setRefunds(refunds.filter((x) => x.key !== r.key))} aria-label="Quitar">
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}
              {refunds.length > 0 && Math.abs(missing) > 0.01 && (
                <p className="pos-error-line">{missing > 0 ? `Falta ${money(missing)}` : `Sobra ${money(-missing)}`}</p>
              )}
            </>
          )}
        </div>

        <Alert onClose={() => setError('')}>{error}</Alert>

        <footer className="erp-return-foot">
          <div className="pos-grand is-left">
            <span>A devolver</span>
            <strong>{money(total)}</strong>
            <small>
              {units} unidad{units === 1 ? '' : 'es'} · {inCurrency(total * rate, 'ves')}
            </small>
          </div>
          <div className="pos-actions">
            <button type="button" className="pos-btn" onClick={onClose}>Cancelar</button>
            <button type="button" className="pos-btn pos-btn-primary" onClick={submit} disabled={busy || !session || units === 0}>
              {busy ? 'Registrando…' : 'Registrar devolución'}
            </button>
          </div>
        </footer>
      </div>
    </Modal>
  );
}
