import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Field } from '../ui';
import { useErp } from './context';
import { LocationSelect, PageHeader, Pill } from './components';
import { loadCashMovements, loadCashSummary } from './salesApi';
import { toNumber } from './payments';
import { dateTime, inCurrency, money, signedCurrency, time, who } from './format';
import { describeError } from '../utils';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Ubicación de trabajo de las pantallas de caja: el vendedor, su tienda; el
// admin elige (por defecto la primera con caja abierta).
function useCashLocation() {
  const { isAdmin, user, locations, cashSessions } = useErp();
  const stores = locations.filter((l) => l.is_active);
  const firstOpen = cashSessions.find((c) => c.status === 'abierta')?.location_id;
  const fallback = firstOpen ?? stores.find((l) => l.type === 'tienda')?.id ?? stores[0]?.id ?? '';
  const [chosen, setChosen] = useState(fallback);
  return [isAdmin ? chosen || fallback : user.location_id, setChosen];
}

// Fondo inicial: se propone el de la última apertura de la ubicación.
export function CashOpenForm({ locationId }) {
  const { paymentMethods, cashSessions, locationMap, openCash } = useErp();
  const cash = paymentMethods.filter((m) => m.is_active && m.is_cash);
  const last = cashSessions.find((c) => c.location_id === locationId);
  const [amounts, setAmounts] = useState(() =>
    Object.fromEntries(cash.map((m) => [m.id, last?.openings[m.id] ? String(last.openings[m.id]) : ''])),
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const opening = {};
    for (const m of cash) {
      const value = toNumber(amounts[m.id] || 0);
      if (!(value >= 0)) {
        setError(`El fondo de «${m.name}» no es válido.`);
        return;
      }
      if (value > 0) opening[m.id] = value;
    }
    setBusy(true);
    const result = await openCash(locationId, opening);
    setBusy(false);
    if (!result.ok) setError(result.error);
  };

  return (
    <div className="erp-cash-open">
      <div>
        <strong>La caja de {locationMap[locationId]?.name ?? 'esta ubicación'} está cerrada.</strong>
        <p className="adm-muted adm-small">Indica con cuánto efectivo empiezas el turno y ábrela para vender.</p>
      </div>
      <div className="erp-cash-open-fields">
        {cash.map((m) => (
          <label key={m.id} className="erp-cash-field">
            <span>Fondo {m.name}</span>
            <span className="erp-money-input">
              <span>{m.currency === 'ves' ? 'Bs' : '$'}</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={amounts[m.id] ?? ''}
                onChange={(e) => setAmounts({ ...amounts, [m.id]: e.target.value })}
                onFocus={(e) => e.target.select()}
              />
            </span>
          </label>
        ))}
        <button type="button" className="adm-btn adm-btn-primary" onClick={submit} disabled={busy || !locationId}>
          {busy ? 'Abriendo…' : 'Abrir caja'}
        </button>
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>
    </div>
  );
}

export function CashSection() {
  const { isAdmin, locations, locationMap, methodMap, paymentMethods, sales, openSessionFor, closeCash, addCashMovement } = useErp();
  const [locationId, setLocationId] = useCashLocation();
  const session = openSessionFor(locationId);
  const sessionId = session?.id;

  const [summary, setSummary] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');

  const reload = useCallback(async () => {
    if (!sessionId) return;
    try {
      const [nextSummary, nextMovements] = await Promise.all([loadCashSummary(sessionId), loadCashMovements(sessionId)]);
      setSummary(nextSummary);
      setMovements(nextMovements);
      setLoadError('');
    } catch (error) {
      setLoadError(describeError(error));
    }
  }, [sessionId]);

  // Las ventas nuevas cambian lo esperado.
  useEffect(() => {
    reload();
  }, [reload, sales]);

  const sessionSales = sales.filter((s) => s.cash_session_id === sessionId && s.status === 'confirmada');
  const sessionTotal = sessionSales.reduce((sum, s) => sum + s.total_usd, 0);

  return (
    <section className="adm-section">
      <PageHeader title="Caja" intro="Abre la caja al empezar el turno y ciérrala contando el dinero.">
        {isAdmin && (
          <LocationSelect locations={locations} value={locationId} onChange={(id) => { setLocationId(id); setNotice(''); }} />
        )}
      </PageHeader>

      <Alert kind="success" onClose={() => setNotice('')}>{notice}</Alert>
      <Alert onClose={() => setLoadError('')}>{loadError}</Alert>

      {!session ? (
        <div className="adm-card">
          <CashOpenForm key={locationId} locationId={locationId} />
        </div>
      ) : (
        <>
          <div className="erp-kpis erp-kpis-compact">
            <div className="erp-mini-stat">
              <span>Caja #{session.number} · {locationMap[locationId]?.name}</span>
              <strong>Abierta {time(session.opened_at)}</strong>
              <small className="adm-muted">por {who(session.opened_by_email)}</small>
            </div>
            <div className="erp-mini-stat">
              <span>Ventas del turno</span>
              <strong>{sessionSales.length}</strong>
            </div>
            <div className="erp-mini-stat">
              <span>Total vendido</span>
              <strong>{money(sessionTotal)}</strong>
            </div>
          </div>

          <SummaryTable summary={summary} methodMap={methodMap} isAdmin={isAdmin} />

          <MovementsCard
            sessionId={session.id}
            movements={movements}
            methods={paymentMethods.filter((m) => m.is_active && m.is_cash)}
            methodMap={methodMap}
            onAdd={async (args) => {
              const result = await addCashMovement(args);
              if (result.ok) await reload();
              return result;
            }}
          />

          <CloseCard
            key={session.id}
            session={session}
            summary={summary}
            methodMap={methodMap}
            isAdmin={isAdmin}
            onClose={async (counts, notes) => {
              const result = await closeCash(session.id, counts, notes);
              if (result.ok) setNotice(`Caja #${session.number} cerrada.${isAdmin ? ' El resultado está en Ventas › Cierres.' : ''}`);
              return result;
            }}
          />
        </>
      )}
    </section>
  );
}

function SummaryTable({ summary, methodMap, isAdmin }) {
  const rows = summary.filter((r) => {
    const m = methodMap[r.method_id];
    return m?.is_cash || r.sales_in || r.change_out || r.refunds_out || r.opening || r.movements_in || r.movements_out;
  });
  const blind = !isAdmin;
  const show = (value, currency) => (value == null ? <span className="adm-muted">—</span> : inCurrency(value, currency));

  return (
    <div className="adm-card adm-table-wrap">
      <table className="adm-table">
        <thead>
          <tr>
            <th>Forma de pago</th>
            <th className="erp-num">Fondo</th>
            <th className="erp-num">Cobros</th>
            <th className="erp-num">Vueltos</th>
            <th className="erp-num">Devoluciones</th>
            <th className="erp-num">Ingresos − retiros</th>
            <th className="erp-num">Esperado</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const m = methodMap[r.method_id];
            return (
              <tr key={r.method_id}>
                <td><strong>{m?.name}</strong></td>
                <td className="erp-num">{inCurrency(r.opening, m?.currency)}</td>
                <td className="erp-num">{show(r.sales_in, m?.currency)}</td>
                <td className="erp-num">{r.change_out ? <>−{show(r.change_out, m?.currency)}</> : show(r.change_out, m?.currency)}</td>
                <td className="erp-num">{r.refunds_out ? <>−{show(r.refunds_out, m?.currency)}</> : show(r.refunds_out, m?.currency)}</td>
                <td className="erp-num">{signedCurrency(r.movements_in - r.movements_out, m?.currency)}</td>
                <td className="erp-num"><strong>{show(r.expected, m?.currency)}</strong></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {blind && <p className="adm-muted adm-small erp-cash-note">El efectivo se cuenta a ciegas: el administrador ve lo esperado y las diferencias.</p>}
    </div>
  );
}

function MovementsCard({ sessionId, movements, methods, methodMap, onAdd }) {
  const [kind, setKind] = useState('retiro');
  const [methodId, setMethodId] = useState(methods[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const value = toNumber(amount);
    if (!(value > 0)) return setError('Indica un monto mayor que 0.');
    if (!reason.trim()) return setError('Indica el motivo.');
    setBusy(true);
    const result = await onAdd({ sessionId, methodId, kind, amount: value, reason: reason.trim() });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setError('');
    setAmount('');
    setReason('');
  };

  const method = methodMap[methodId];

  return (
    <div className="adm-card">
      <h2>Ingresos y retiros de efectivo</h2>
      <form className="erp-cash-move" onSubmit={submit}>
        <div className="erp-segmented" role="radiogroup" aria-label="Tipo de movimiento">
          {[['retiro', 'Retiro'], ['ingreso', 'Ingreso']].map(([value, label]) => (
            <button key={value} type="button" role="radio" aria-checked={kind === value} className={kind === value ? 'is-active' : ''} onClick={() => setKind(value)}>
              {label}
            </button>
          ))}
        </div>
        <select value={methodId} onChange={(e) => setMethodId(e.target.value)} aria-label="Forma de pago">
          {methods.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
        <label className="erp-money-input">
          <span>{method?.currency === 'ves' ? 'Bs' : '$'}</span>
          <input type="text" inputMode="decimal" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Monto" />
        </label>
        <input type="text" className="erp-cash-reason" placeholder="Motivo (ej. pago de delivery)" value={reason} onChange={(e) => setReason(e.target.value)} />
        <button type="submit" className="adm-btn adm-btn-secondary" disabled={busy}>
          {busy ? 'Guardando…' : 'Registrar'}
        </button>
      </form>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {movements.length > 0 && (
        <table className="adm-table erp-cash-moves">
          <tbody>
            {movements.map((mv) => (
              <tr key={mv.id}>
                <td className="adm-muted">{time(mv.created_at)}</td>
                <td>{mv.kind === 'retiro' ? <Pill tone="warning">Retiro</Pill> : <Pill tone="success">Ingreso</Pill>}</td>
                <td>{mv.reason}</td>
                <td className="adm-muted">{who(mv.created_by_email)}</td>
                <td className="erp-num"><strong>{mv.kind === 'retiro' ? '−' : '+'}{inCurrency(mv.amount, methodMap[mv.method_id]?.currency)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function CloseCard({ session, summary, methodMap, isAdmin, onClose }) {
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState({});
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Se cuenta todo el efectivo y cada forma de pago que tuvo movimiento.
  const rows = useMemo(
    () =>
      summary.filter((r) => {
        const m = methodMap[r.method_id];
        return m?.is_cash || r.sales_in || r.change_out || r.refunds_out || r.opening || r.movements_in || r.movements_out;
      }),
    [summary, methodMap],
  );

  const start = () => {
    // Lo que no es efectivo (pago móvil, Zelle…) se propone con lo esperado para solo verificarlo.
    setCounts(
      Object.fromEntries(rows.map((r) => [r.method_id, !methodMap[r.method_id]?.is_cash && r.expected != null ? String(r.expected) : ''])),
    );
    setOpen(true);
  };

  const submit = async () => {
    const parsed = {};
    for (const r of rows) {
      const text = counts[r.method_id];
      const value = toNumber(text);
      if (text === '' || text == null || !(value >= 0)) {
        setError(`Indica cuánto hay en «${methodMap[r.method_id]?.name}» (0 si no hay nada).`);
        return;
      }
      parsed[r.method_id] = value;
    }
    if (!window.confirm(`¿Cerrar la caja #${session.number}? Después no se podrá vender ni anular ventas de este turno.`)) return;
    setBusy(true);
    const result = await onClose(parsed, notes);
    setBusy(false);
    if (!result.ok) setError(result.error);
  };

  if (!open) {
    return (
      <div className="adm-card erp-cash-close-cta">
        <div>
          <h2>Cierre de caja</h2>
          <p className="adm-muted">Al terminar el turno, cuenta el dinero de cada forma de pago.</p>
        </div>
        <button type="button" className="adm-btn adm-btn-primary" onClick={start}>Cerrar caja</button>
      </div>
    );
  }

  return (
    <div className="adm-card">
      <h2>Cierre de caja #{session.number}</h2>
      <table className="adm-table erp-cash-count">
        <thead>
          <tr>
            <th>Forma de pago</th>
            <th>Contado</th>
            {isAdmin && <th className="erp-num">Esperado</th>}
            {isAdmin && <th className="erp-num">Diferencia</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const m = methodMap[r.method_id];
            const text = counts[r.method_id] ?? '';
            const diff = text === '' || r.expected == null ? null : round2(toNumber(text) - r.expected);
            return (
              <tr key={r.method_id}>
                <td>
                  <strong>{m?.name}</strong>
                  {!m?.is_cash && <div className="adm-muted adm-small">Verifica contra el banco</div>}
                </td>
                <td>
                  <label className="erp-money-input">
                    <span>{m?.currency === 'ves' ? 'Bs' : '$'}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={text}
                      onChange={(e) => setCounts({ ...counts, [r.method_id]: e.target.value })}
                      onFocus={(e) => e.target.select()}
                      aria-label={`Contado en ${m?.name}`}
                    />
                  </label>
                </td>
                {isAdmin && <td className="erp-num adm-muted">{inCurrency(r.expected, m?.currency)}</td>}
                {isAdmin && (
                  <td className="erp-num">
                    {diff == null ? '—' : <DiffLabel value={diff} currency={m?.currency} />}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <Field label="Observaciones (opcional)" wide>
        <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej. se depositó el efectivo en el banco" />
      </Field>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <div className="adm-form-actions">
        <button type="button" className="adm-btn adm-btn-primary" onClick={submit} disabled={busy}>
          {busy ? 'Cerrando…' : 'Confirmar cierre'}
        </button>
        <button type="button" className="adm-btn adm-btn-secondary" onClick={() => { setOpen(false); setError(''); }}>Cancelar</button>
      </div>
    </div>
  );
}

function DiffLabel({ value, currency }) {
  if (Math.abs(value) < 0.005) return <span className="erp-text-success">Cuadra</span>;
  return (
    <span className={value < 0 ? 'erp-text-danger' : 'erp-text-warning'}>
      {value < 0 ? 'Falta ' : 'Sobra '}
      {inCurrency(Math.abs(value), currency)}
    </span>
  );
}

// ---------------------------------------------------------------------------- Cierres (admin)
export function CashHistorySection() {
  const { cashSessions, locations, locationMap, methodMap, sales } = useErp();
  const [location, setLocation] = useState('all');
  const [openId, setOpenId] = useState(null);

  const closed = cashSessions.filter((c) => c.status === 'cerrada' && (location === 'all' || c.location_id === location));

  // Diferencia total por moneda.
  const diffs = (c) => {
    const out = { usd: 0, ves: 0 };
    for (const k of c.counts) out[methodMap[k.method_id]?.currency ?? 'usd'] += k.counted - k.expected;
    return { usd: round2(out.usd), ves: round2(out.ves) };
  };

  return (
    <section className="adm-section erp-section-wide">
      <PageHeader title="Cierres de caja" intro="Resultado de cada turno: lo esperado contra lo contado." />
      <div className="adm-toolbar erp-toolbar">
        <LocationSelect locations={locations} value={location} onChange={setLocation} includeAll />
      </div>
      <div className="adm-card adm-table-wrap">
        {closed.length === 0 ? (
          <p className="adm-muted">Todavía no hay cierres.</p>
        ) : (
          <table className="adm-table erp-table-click">
            <thead>
              <tr>
                <th>Caja</th>
                <th>Ubicación</th>
                <th>Apertura</th>
                <th>Cierre</th>
                <th>Cerró</th>
                <th className="erp-num">Ventas</th>
                <th>Resultado</th>
              </tr>
            </thead>
            <tbody>
              {closed.map((c) => {
                const d = diffs(c);
                const ok = Math.abs(d.usd) < 0.005 && Math.abs(d.ves) < 0.005;
                const own = sales.filter((s) => s.cash_session_id === c.id && s.status === 'confirmada');
                const isOpen = openId === c.id;
                return (
                  <Fragment key={c.id}>
                    <tr className={isOpen ? 'is-open' : ''} onClick={() => setOpenId(isOpen ? null : c.id)}>
                      <td><strong>#{c.number}</strong></td>
                      <td>{locationMap[c.location_id]?.name}</td>
                      <td className="adm-muted">{dateTime(c.opened_at)}</td>
                      <td className="adm-muted">{dateTime(c.closed_at)}</td>
                      <td>{who(c.closed_by_email)}</td>
                      <td className="erp-num">{own.length} · {money(own.reduce((s, x) => s + x.total_usd, 0))}</td>
                      <td>
                        {ok ? (
                          <Pill tone="success">Cuadra</Pill>
                        ) : (
                          <span className="erp-cash-diffs">
                            {d.usd !== 0 && <Pill tone={d.usd < 0 ? 'danger' : 'warning'}>{d.usd < 0 ? 'Falta' : 'Sobra'} {money(Math.abs(d.usd))}</Pill>}
                            {d.ves !== 0 && <Pill tone={d.ves < 0 ? 'danger' : 'warning'}>{d.ves < 0 ? 'Falta' : 'Sobra'} {inCurrency(Math.abs(d.ves), 'ves')}</Pill>}
                          </span>
                        )}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="erp-detail-row">
                        <td colSpan={7}>
                          <div className="erp-detail">
                            <table className="erp-detail-table">
                              <thead>
                                <tr>
                                  <th>Forma de pago</th>
                                  <th className="erp-num">Fondo</th>
                                  <th className="erp-num">Esperado</th>
                                  <th className="erp-num">Contado</th>
                                  <th className="erp-num">Diferencia</th>
                                </tr>
                              </thead>
                              <tbody>
                                {c.counts.map((k) => {
                                  const m = methodMap[k.method_id];
                                  return (
                                    <tr key={k.method_id}>
                                      <td>{m?.name}</td>
                                      <td className="erp-num adm-muted">{inCurrency(c.openings[k.method_id] ?? 0, m?.currency)}</td>
                                      <td className="erp-num">{inCurrency(k.expected, m?.currency)}</td>
                                      <td className="erp-num">{inCurrency(k.counted, m?.currency)}</td>
                                      <td className="erp-num"><DiffLabel value={round2(k.counted - k.expected)} currency={m?.currency} /></td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                            <div className="erp-detail-side">
                              <div><span className="adm-muted">Abrió</span> {who(c.opened_by_email)}</div>
                              <div><span className="adm-muted">Observaciones</span> {c.notes || '—'}</div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
