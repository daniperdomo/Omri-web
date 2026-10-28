import { Fragment, useState } from 'react';
import { useErp } from './context';
import { LocationSelect, PageHeader, Pill } from './components';
import { dateTime, inCurrency, money, returnReasonLabel, who } from './format';

const KINDS = [
  { value: 'all', label: 'Todas' },
  { value: 'reintegro', label: 'Reintegro de dinero' },
  { value: 'credito', label: 'Notas de crédito' },
  { value: 'saldo', label: 'Notas con saldo' },
];

export default function ReturnsSection() {
  const { returns, sales, variantMap, locations, locationMap, methodMap } = useErp();
  const [location, setLocation] = useState('all');
  const [kind, setKind] = useState('all');
  const [openId, setOpenId] = useState(null);

  const saleById = Object.fromEntries(sales.map((s) => [s.id, s]));
  const rows = returns.filter((r) => {
    if (location !== 'all' && r.location_id !== location) return false;
    if (kind === 'saldo') return r.refund_kind === 'credito' && r.credit_balance_usd > 0;
    return kind === 'all' || r.refund_kind === kind;
  });
  const total = rows.reduce((s, r) => s + r.total_usd, 0);
  const pendingCredit = rows.reduce((s, r) => s + r.credit_balance_usd, 0);

  return (
    <section className="adm-section erp-section-wide">
      <PageHeader title="Devoluciones" intro="Cada devolución con su reintegro. Las notas de crédito se usan como forma de pago en la caja." />

      <div className="adm-toolbar erp-toolbar">
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          {KINDS.map((k) => (
            <option key={k.value} value={k.value}>{k.label}</option>
          ))}
        </select>
        <LocationSelect locations={locations} value={location} onChange={setLocation} includeAll />
      </div>

      <div className="erp-kpis erp-kpis-compact">
        <div className="erp-mini-stat"><span>Devoluciones</span><strong>{rows.length}</strong></div>
        <div className="erp-mini-stat"><span>Total devuelto</span><strong>{money(total)}</strong></div>
        <div className="erp-mini-stat"><span>Saldo en notas de crédito</span><strong>{money(pendingCredit)}</strong></div>
      </div>

      <div className="adm-card adm-table-wrap">
        {rows.length === 0 ? (
          <p className="adm-muted">No hay devoluciones con esos filtros.</p>
        ) : (
          <table className="adm-table erp-table-click">
            <thead>
              <tr>
                <th>Nº</th>
                <th>Fecha</th>
                <th>Venta</th>
                <th>Cliente</th>
                <th>Motivo</th>
                <th>Reintegro</th>
                <th className="erp-num">Total</th>
                <th>Registró</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const sale = saleById[r.sale_id];
                const open = openId === r.id;
                return (
                  <Fragment key={r.id}>
                    <tr className={open ? 'is-open' : ''} onClick={() => setOpenId(open ? null : r.id)}>
                      <td><strong>D-{r.number}</strong></td>
                      <td className="adm-muted">{dateTime(r.created_at)}</td>
                      <td>{sale ? `V-${sale.number}` : '—'} · {locationMap[r.location_id]?.name}</td>
                      <td>{r.customer?.name ?? <span className="adm-muted">Consumidor final</span>}</td>
                      <td>{returnReasonLabel(r.reason)}</td>
                      <td>
                        {r.refund_kind === 'credito' ? (
                          r.credit_balance_usd > 0 ? (
                            <Pill tone="warning">Nota · saldo {money(r.credit_balance_usd)}</Pill>
                          ) : (
                            <Pill>Nota usada</Pill>
                          )
                        ) : (
                          r.refunds.map((f) => `${methodMap[f.method_id]?.name} ${inCurrency(f.amount, f.currency)}`).join(' + ')
                        )}
                      </td>
                      <td className="erp-num"><strong>{money(r.total_usd)}</strong></td>
                      <td className="adm-muted">{who(r.created_by_email)}</td>
                    </tr>
                    {open && (
                      <tr className="erp-detail-row">
                        <td colSpan={8}>
                          <div className="erp-detail">
                            <table className="erp-detail-table">
                              <thead>
                                <tr>
                                  <th>Producto</th>
                                  <th className="erp-num">Cant.</th>
                                  <th className="erp-num">Pagado c/u</th>
                                  <th>Inventario</th>
                                </tr>
                              </thead>
                              <tbody>
                                {r.lines.map((l) => {
                                  const v = variantMap[l.variant_id];
                                  return (
                                    <tr key={l.sale_line_id}>
                                      <td>{v ? `${v.product}${v.color ? ` · ${v.color}` : ''}` : '—'} <span className="adm-muted adm-small">{v?.sku}</span></td>
                                      <td className="erp-num">{l.quantity}</td>
                                      <td className="erp-num">{money(l.unit_refund_usd)}</td>
                                      <td>{l.restock ? 'Volvió al stock' : <span className="erp-text-danger">Dañado (no volvió)</span>}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                            <div className="erp-detail-side">
                              <div><span className="adm-muted">Detalle</span> {r.notes || '—'}</div>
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
