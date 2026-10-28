import { Fragment, useState } from 'react';
import { Alert } from '../ui';
import { useErp } from './context';
import { saleCost } from './selectors';
import { ChannelTag, LocationSelect, PageHeader, Pill } from './components';
import { SkuCell } from './LineItems';
import { CHANNELS, bs, dateTime, formatDoc, inCurrency, isToday, money, pct, returnReasonLabel, withinDays } from './format';
import ReturnDialog from './ReturnDialog';

const PERIODS = [
  { value: 'today', label: 'Hoy' },
  { value: '7', label: 'Últimos 7 días' },
  { value: '30', label: 'Últimos 30 días' },
  { value: 'all', label: 'Todo' },
];

export default function SalesHistorySection() {
  const { sales, isAdmin, user, scope, locations, locationMap, staffMap, methodMap, cashSessions, voidSale, returns, returnedByLine, canReturn } =
    useErp();
  const closedSessions = new Set(cashSessions.filter((c) => c.status === 'cerrada').map((c) => c.id));
  const [period, setPeriod] = useState('7');
  const [channel, setChannel] = useState('all');
  const [location, setLocation] = useState(scope);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [returning, setReturning] = useState(null);

  const term = search.trim().toLowerCase();
  const rows = sales.filter((s) => {
    if (!isAdmin && s.seller_id !== user.id) return false;
    if (isAdmin && location !== 'all' && s.location_id !== location) return false;
    if (channel !== 'all' && s.channel !== channel) return false;
    if (period === 'today' && !isToday(s.placed_at)) return false;
    if (period !== 'today' && period !== 'all' && !withinDays(s.placed_at, Number(period))) return false;
    if (
      term &&
      !`v-${s.number}`.includes(term) &&
      !`${s.customer?.name ?? ''} ${s.customer?.doc_number ?? ''}`.toLowerCase().includes(term) &&
      !s.items.some((i) => i.sku.toLowerCase().includes(term) || i.product.toLowerCase().includes(term))
    )
      return false;
    return true;
  });

  const valid = rows.filter((s) => s.status === 'confirmada');
  const total = valid.reduce((sum, s) => sum + s.total_usd, 0);
  const totalVes = valid.reduce((sum, s) => sum + s.total_ves, 0);
  // Devoluciones de las ventas mostradas: restan del total; lo que vuelve al stock recupera su costo.
  const validIds = new Set(valid.map((s) => s.id));
  const rowReturns = returns.filter((r) => validIds.has(r.sale_id));
  const refunded = rowReturns.reduce((sum, r) => sum + r.total_usd, 0);
  const itemByLine = Object.fromEntries(valid.flatMap((s) => s.items.map((i) => [i.sale_line_id, i])));
  const restockedCost = rowReturns.reduce(
    (sum, r) => sum + r.lines.filter((l) => l.restock).reduce((a, l) => a + (itemByLine[l.sale_line_id]?.unit_cost_usd ?? 0) * l.quantity, 0),
    0,
  );
  const net = total - refunded;
  const profit = net - (valid.reduce((sum, s) => sum + saleCost(s), 0) - restockedCost);

  const handleVoid = async (sale) => {
    const reason = window.prompt(`Motivo para anular V-${sale.number}. El stock vuelve a ${locationMap[sale.location_id]?.name}.`);
    if (reason === null) return;
    const result = await voidSale(sale.id, reason.trim() || 'Sin motivo');
    if (result.ok) setNotice(`Venta V-${sale.number} anulada y stock devuelto.`);
    else setError(result.error);
  };

  return (
    <section className="adm-section erp-section-wide">
      <PageHeader
        title={isAdmin ? 'Historial de ventas' : 'Mis ventas'}
        intro="Las ventas no se borran: si hay un error se anulan y el stock vuelve a la ubicación."
      >
        <a href="#nueva-venta" className="adm-btn adm-btn-primary">+ Nueva venta</a>
      </PageHeader>

      <Alert kind="success" onClose={() => setNotice('')}>{notice}</Alert>
      <Alert onClose={() => setError('')}>{error}</Alert>

      <div className="adm-toolbar erp-toolbar">
        <input type="search" placeholder="Buscar Nº, cliente, producto o SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={period} onChange={(e) => setPeriod(e.target.value)}>
          {PERIODS.map((p) => (
            <option key={p.value} value={p.value}>{p.label}</option>
          ))}
        </select>
        <select value={channel} onChange={(e) => setChannel(e.target.value)}>
          <option value="all">Todos los canales</option>
          {CHANNELS.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        {isAdmin && <LocationSelect locations={locations} value={location} onChange={setLocation} includeAll />}
      </div>

      <div className="erp-kpis erp-kpis-compact">
        <div className="erp-mini-stat"><span>Ventas</span><strong>{valid.length}</strong></div>
        <div className="erp-mini-stat"><span>Total USD</span><strong>{money(total)}</strong></div>
        <div className="erp-mini-stat"><span>Total Bs.</span><strong>{bs(totalVes)}</strong></div>
        {refunded > 0 && (
          <div className="erp-mini-stat">
            <span>Devoluciones</span>
            <strong className="erp-discount-off">−{money(refunded)}</strong>
            <small className="adm-muted">Neto {money(net)}</small>
          </div>
        )}
        {isAdmin && (
          <div className="erp-mini-stat">
            <span>Utilidad</span>
            <strong>{money(profit)} <small className="adm-muted">{net ? pct(profit / net) : ''}</small></strong>
          </div>
        )}
      </div>

      <div className="adm-card adm-table-wrap">
        {rows.length === 0 ? (
          <p className="adm-muted">No hay ventas con esos filtros.</p>
        ) : (
          <table className="adm-table erp-table-click">
            <thead>
              <tr>
                <th>Nº</th>
                <th>Fecha</th>
                <th>Canal</th>
                <th>Ubicación</th>
                <th>Cliente</th>
                <th>Vendedor</th>
                <th className="erp-num">Art.</th>
                <th className="erp-num">Total USD</th>
                <th className="erp-num">Total Bs.</th>
                {isAdmin && <th className="erp-num">Utilidad</th>}
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const open = openId === s.id;
                const cost = saleCost(s);
                const voided = s.status === 'anulada';
                const saleReturns = returns.filter((r) => r.sale_id === s.id);
                const sold = s.items.reduce((a, i) => a + i.quantity, 0);
                const returnedUnits = s.items.reduce((a, i) => a + (returnedByLine[i.sale_line_id] ?? 0), 0);
                const canReturnThis = canReturn && !voided && returnedUnits < sold && (isAdmin || s.location_id === user.location_id);
                return (
                  <Fragment key={s.id}>
                    <tr className={`${voided ? 'adm-row-inactive' : ''} ${open ? 'is-open' : ''}`} onClick={() => setOpenId(open ? null : s.id)}>
                      <td><strong>V-{s.number}</strong></td>
                      <td className="adm-muted">{dateTime(s.placed_at)}</td>
                      <td><ChannelTag channel={s.channel} /></td>
                      <td>{locationMap[s.location_id]?.name}</td>
                      <td>{s.customer ? s.customer.name : <span className="adm-muted">Consumidor final</span>}</td>
                      <td>{staffMap[s.seller_id]?.name}</td>
                      <td className="erp-num">{s.items.reduce((a, i) => a + i.quantity, 0)}</td>
                      <td className="erp-num"><strong>{money(s.total_usd)}</strong></td>
                      <td className="erp-num adm-muted">{bs(s.total_ves)}</td>
                      {isAdmin && <td className="erp-num">{money(s.total_usd - cost)}</td>}
                      <td>
                        {voided ? (
                          <Pill tone="danger">Anulada</Pill>
                        ) : returnedUnits >= sold ? (
                          <Pill tone="warning">Devuelta</Pill>
                        ) : returnedUnits > 0 ? (
                          <Pill tone="warning">Dev. parcial</Pill>
                        ) : (
                          <Pill tone="success">Confirmada</Pill>
                        )}
                      </td>
                    </tr>
                    {open && (
                      <tr className="erp-detail-row">
                        <td colSpan={isAdmin ? 11 : 10}>
                          <div className="erp-detail">
                            <table className="erp-detail-table">
                              <thead>
                                <tr>
                                  <th>Producto</th>
                                  <th className="erp-num">Cant.</th>
                                  <th className="erp-num">Precio</th>
                                  <th className="erp-num">Descuento</th>
                                  {isAdmin && <th className="erp-num">Costo unit.</th>}
                                  <th className="erp-num">Subtotal</th>
                                </tr>
                              </thead>
                              <tbody>
                                {s.items.map((i) => (
                                  <tr key={i.variant_id}>
                                    <td><SkuCell variant={i} /></td>
                                    <td className="erp-num">
                                      {i.quantity}
                                      {returnedByLine[i.sale_line_id] > 0 && <div className="erp-discount-off adm-small">{returnedByLine[i.sale_line_id]} dev.</div>}
                                    </td>
                                    <td className="erp-num">
                                      {money(i.unit_price_usd)}
                                      {i.unit_price_usd !== i.list_price_usd && <span className="erp-modified"> modificado</span>}
                                    </td>
                                    <td className="erp-num">
                                      {i.discount_usd > 0 ? <span className="erp-discount-off">−{money(i.discount_usd)}</span> : <span className="adm-muted">—</span>}
                                    </td>
                                    {isAdmin && <td className="erp-num adm-muted">{money(i.unit_cost_usd)}</td>}
                                    <td className="erp-num">{money(i.unit_price_usd * i.quantity - i.discount_usd)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            <div className="erp-detail-side">
                              {s.discount_usd > 0 && (
                                <>
                                  <div><span className="adm-muted">Subtotal</span> {money(s.subtotal_usd)}</div>
                                  <div><span className="adm-muted">Descuento general</span> <span className="erp-discount-off">−{money(s.discount_usd)}</span></div>
                                </>
                              )}
                              <div>
                                <span className="adm-muted">Cliente</span>
                                {s.customer ? (
                                  <>
                                    {s.customer.name} · {formatDoc(s.customer)}
                                    {s.customer.phone && <div className="adm-small">{s.customer.phone}</div>}
                                  </>
                                ) : (
                                  'Consumidor final'
                                )}
                              </div>
                              {s.payments.length > 0 && (
                                <div>
                                  <span className="adm-muted">Pagos</span>
                                  {s.payments.map((p, idx) => (
                                    <div key={idx} className={p.kind === 'vuelto' ? 'erp-discount-off' : undefined}>
                                      {p.kind === 'vuelto' ? 'Vuelto ' : ''}
                                      {methodMap[p.method_id]?.name}: {p.kind === 'vuelto' ? '−' : ''}
                                      {inCurrency(p.amount, p.currency)}
                                      {p.reference && <span className="adm-muted adm-small"> · ref. {p.reference}</span>}
                                    </div>
                                  ))}
                                </div>
                              )}
                              <div><span className="adm-muted">Tasa usada</span> {bs(s.exchange_rate_ves)} / USD</div>
                              {saleReturns.length > 0 && (
                                <div>
                                  <span className="adm-muted">Devoluciones</span>
                                  {saleReturns.map((r) => (
                                    <div key={r.id} className="erp-return-row">
                                      <strong>D-{r.number}</strong> · −{money(r.total_usd)} · {returnReasonLabel(r.reason)}
                                      <div className="adm-small adm-muted">
                                        {r.refund_kind === 'credito'
                                          ? `Nota de crédito · saldo ${money(r.credit_balance_usd)}`
                                          : r.refunds.map((f) => `${methodMap[f.method_id]?.name} ${inCurrency(f.amount, f.currency)}`).join(' + ')}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {canReturnThis && (
                                <button type="button" className="adm-btn adm-btn-secondary" onClick={(e) => { e.stopPropagation(); setReturning(s); }}>
                                  Devolver o cambiar
                                </button>
                              )}
                              {voided && (
                                <div className="erp-text-danger">
                                  Anulada el {dateTime(s.voided_at ?? s.placed_at)} · {s.void_reason}
                                </div>
                              )}
                              {isAdmin && !voided && closedSessions.has(s.cash_session_id) && (
                                <div className="adm-muted adm-small">La caja de esta venta ya se cerró: usa «Devolver o cambiar».</div>
                              )}
                              {isAdmin && !voided && !closedSessions.has(s.cash_session_id) && saleReturns.length === 0 && (
                                <button type="button" className="adm-btn adm-btn-danger" onClick={(e) => { e.stopPropagation(); handleVoid(s); }}>
                                  Anular venta
                                </button>
                              )}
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
      {returning && (
        <ReturnDialog
          sale={returning}
          onClose={() => {
            setReturning(null);
          }}
        />
      )}
    </section>
  );
}
