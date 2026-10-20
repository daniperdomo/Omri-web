import { Fragment, useState } from 'react';
import { Alert } from '../ui';
import { useErp } from './context';
import { saleCost } from './selectors';
import { ChannelTag, LocationSelect, PageHeader, Pill } from './components';
import { SkuCell } from './LineItems';
import { CHANNELS, bs, dateTime, isToday, money, pct, withinDays } from './format';

const PERIODS = [
  { value: 'today', label: 'Hoy' },
  { value: '7', label: 'Últimos 7 días' },
  { value: '30', label: 'Últimos 30 días' },
  { value: 'all', label: 'Todo' },
];

export default function SalesHistorySection() {
  const { sales, isAdmin, user, scope, locations, locationMap, staffMap, voidSale } = useErp();
  const [period, setPeriod] = useState('7');
  const [channel, setChannel] = useState('all');
  const [location, setLocation] = useState(scope);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const term = search.trim().toLowerCase();
  const rows = sales.filter((s) => {
    if (!isAdmin && s.seller_id !== user.id) return false;
    if (isAdmin && location !== 'all' && s.location_id !== location) return false;
    if (channel !== 'all' && s.channel !== channel) return false;
    if (period === 'today' && !isToday(s.placed_at)) return false;
    if (period !== 'today' && period !== 'all' && !withinDays(s.placed_at, Number(period))) return false;
    if (term && !`v-${s.number}`.includes(term) && !s.items.some((i) => i.sku.toLowerCase().includes(term) || i.product.toLowerCase().includes(term))) return false;
    return true;
  });

  const valid = rows.filter((s) => s.status === 'confirmada');
  const total = valid.reduce((sum, s) => sum + s.total_usd, 0);
  const totalVes = valid.reduce((sum, s) => sum + s.total_ves, 0);
  const profit = total - valid.reduce((sum, s) => sum + saleCost(s), 0);

  const handleVoid = (sale) => {
    const reason = window.prompt(`Motivo para anular V-${sale.number}. El stock vuelve a ${locationMap[sale.location_id]?.name}.`);
    if (reason === null) return;
    const result = voidSale(sale.id, reason.trim() || 'Sin motivo');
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
        <input type="search" placeholder="Buscar Nº, producto o SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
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
        {isAdmin && (
          <div className="erp-mini-stat">
            <span>Utilidad</span>
            <strong>{money(profit)} <small className="adm-muted">{total ? pct(profit / total) : ''}</small></strong>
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
                return (
                  <Fragment key={s.id}>
                    <tr className={`${voided ? 'adm-row-inactive' : ''} ${open ? 'is-open' : ''}`} onClick={() => setOpenId(open ? null : s.id)}>
                      <td><strong>V-{s.number}</strong></td>
                      <td className="adm-muted">{dateTime(s.placed_at)}</td>
                      <td><ChannelTag channel={s.channel} /></td>
                      <td>{locationMap[s.location_id]?.name}</td>
                      <td>{staffMap[s.seller_id]?.name}</td>
                      <td className="erp-num">{s.items.reduce((a, i) => a + i.quantity, 0)}</td>
                      <td className="erp-num"><strong>{money(s.total_usd)}</strong></td>
                      <td className="erp-num adm-muted">{bs(s.total_ves)}</td>
                      {isAdmin && <td className="erp-num">{money(s.total_usd - cost)}</td>}
                      <td>{voided ? <Pill tone="danger">Anulada</Pill> : <Pill tone="success">Confirmada</Pill>}</td>
                    </tr>
                    {open && (
                      <tr className="erp-detail-row">
                        <td colSpan={isAdmin ? 10 : 9}>
                          <div className="erp-detail">
                            <table className="erp-detail-table">
                              <thead>
                                <tr>
                                  <th>Producto</th>
                                  <th className="erp-num">Cant.</th>
                                  <th className="erp-num">Precio lista</th>
                                  <th className="erp-num">Precio venta</th>
                                  {isAdmin && <th className="erp-num">Costo unit.</th>}
                                  <th className="erp-num">Subtotal</th>
                                </tr>
                              </thead>
                              <tbody>
                                {s.items.map((i) => (
                                  <tr key={i.variant_id}>
                                    <td><SkuCell variant={i} /></td>
                                    <td className="erp-num">{i.quantity}</td>
                                    <td className="erp-num adm-muted">{money(i.list_price_usd)}</td>
                                    <td className="erp-num">
                                      {money(i.unit_price_usd)}
                                      {i.unit_price_usd !== i.list_price_usd && <span className="erp-modified"> modificado</span>}
                                    </td>
                                    {isAdmin && <td className="erp-num adm-muted">{money(i.unit_cost_usd)}</td>}
                                    <td className="erp-num">{money(i.unit_price_usd * i.quantity)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            <div className="erp-detail-side">
                              <div><span className="adm-muted">Tasa usada</span> {bs(s.exchange_rate_ves)} / USD</div>
                              {voided && (
                                <div className="erp-text-danger">
                                  Anulada el {dateTime(s.voided_at ?? s.placed_at)} · {s.void_reason}
                                </div>
                              )}
                              {isAdmin && !voided && (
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
    </section>
  );
}
