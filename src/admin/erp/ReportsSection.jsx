import { useState } from 'react';
import { Download } from 'lucide-react';
import { useErp } from './context';
import { Kpi, LocationSelect, PageHeader } from './components';
import { channelLabel, inCurrency, int, money, pct } from './format';
import { exportExcel } from './excel';

// Reportes de ventas confirmadas: por producto, forma de pago y vendedor, con margen.
// El descuento general de cada venta se reparte entre sus líneas según su peso,
// así la suma de los productos coincide con el total vendido.

const toInputDate = (d) => {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

const PRESETS = [
  { id: 'hoy', label: 'Hoy', days: 0 },
  { id: '7', label: '7 días', days: 6 },
  { id: '30', label: '30 días', days: 29 },
  { id: 'mes', label: 'Este mes' },
];

function presetRange(id) {
  const today = new Date();
  if (id === 'mes') return { from: toInputDate(new Date(today.getFullYear(), today.getMonth(), 1)), to: toInputDate(today) };
  const days = PRESETS.find((p) => p.id === id)?.days ?? 0;
  return { from: toInputDate(new Date(today.getTime() - days * 86400000)), to: toInputDate(today) };
}

const margin = (revenue, cost) => (revenue > 0 ? (revenue - cost) / revenue : 0);

const TABS = [
  { id: 'productos', label: 'Por producto' },
  { id: 'pagos', label: 'Por forma de pago' },
  { id: 'vendedores', label: 'Por vendedor' },
];

export default function ReportsSection() {
  const { sales, locations, locationMap, staffMap, methodMap } = useErp();
  const [preset, setPreset] = useState('30');
  const [range, setRange] = useState(() => presetRange('30'));
  const [location, setLocation] = useState('all');
  const [tab, setTab] = useState('productos');

  const choosePreset = (id) => {
    setPreset(id);
    setRange(presetRange(id));
  };

  const from = new Date(`${range.from}T00:00:00`);
  const to = new Date(`${range.to}T23:59:59.999`);
  const rows = sales.filter((s) => {
    if (s.status !== 'confirmada') return false;
    if (location !== 'all' && s.location_id !== location) return false;
    const at = new Date(s.placed_at);
    return at >= from && at <= to;
  });

  // ------------------------------------------------------------ Agregados
  const products = {};
  const sellers = {};
  const methods = {};
  let revenue = 0;
  let cost = 0;
  let units = 0;
  let discounts = 0;

  for (const s of rows) {
    const lineNets = s.items.map((i) => i.unit_price_usd * i.quantity - i.discount_usd);
    const base = lineNets.reduce((a, b) => a + b, 0);
    const factor = base > 0 ? s.total_usd / base : 0;
    const saleCostUsd = s.items.reduce((sum, i) => sum + i.unit_cost_usd * i.quantity, 0);
    const saleUnits = s.items.reduce((sum, i) => sum + i.quantity, 0);

    revenue += s.total_usd;
    cost += saleCostUsd;
    units += saleUnits;
    discounts += s.discount_usd + s.items.reduce((sum, i) => sum + i.discount_usd, 0);

    s.items.forEach((i, idx) => {
      const p = (products[i.variant_id] ??= { sku: i.sku, product: i.product, color: i.color, units: 0, revenue: 0, cost: 0 });
      p.units += i.quantity;
      p.revenue += lineNets[idx] * factor;
      p.cost += i.unit_cost_usd * i.quantity;
    });

    const seller = (sellers[s.seller_id] ??= { name: staffMap[s.seller_id]?.name ?? 'Usuario eliminado', sales: 0, units: 0, revenue: 0, cost: 0 });
    seller.sales += 1;
    seller.units += saleUnits;
    seller.revenue += s.total_usd;
    seller.cost += saleCostUsd;

    for (const p of s.payments) {
      const sign = p.kind === 'vuelto' ? -1 : 1;
      const m = (methods[p.method_id] ??= {
        name: methodMap[p.method_id]?.name ?? 'Forma de pago eliminada',
        currency: p.currency,
        count: 0,
        amount: 0,
        usd: 0,
        change: 0,
      });
      if (sign > 0) m.count += 1;
      else m.change += p.amount;
      m.amount += sign * p.amount;
      m.usd += sign * p.amount_usd;
    }
  }

  const productRows = Object.values(products).sort((a, b) => b.revenue - a.revenue);
  const sellerRows = Object.values(sellers).sort((a, b) => b.revenue - a.revenue);
  const methodRows = Object.values(methods).sort((a, b) => b.usd - a.usd);
  const methodTotal = methodRows.reduce((s, m) => s + m.usd, 0);
  const profit = revenue - cost;

  // ------------------------------------------------------------ Excel
  const download = () => {
    const place = location === 'all' ? 'todas' : locationMap[location]?.name ?? '';
    exportExcel(`reporte-ventas_${range.from}_${range.to}_${place}`, [
      {
        name: 'Resumen',
        columns: [{ label: 'Indicador' }, { label: 'Valor', type: 'money' }],
        rows: [
          ['Desde', range.from],
          ['Hasta', range.to],
          ['Ubicación', location === 'all' ? 'Todas' : locationMap[location]?.name],
          ['Ventas', rows.length],
          ['Unidades', units],
          ['Ventas netas (USD)', revenue],
          ['Descuentos (USD)', discounts],
          ['Costo (USD)', cost],
          ['Utilidad (USD)', profit],
          ['Margen', `${(margin(revenue, cost) * 100).toFixed(1)} %`],
          ['Ticket promedio (USD)', rows.length ? revenue / rows.length : 0],
        ],
      },
      {
        name: 'Por producto',
        columns: [
          { label: 'SKU' },
          { label: 'Producto' },
          { label: 'Color' },
          { label: 'Unidades', type: 'number' },
          { label: 'Ventas USD', type: 'money' },
          { label: 'Costo USD', type: 'money' },
          { label: 'Utilidad USD', type: 'money' },
          { label: 'Margen', type: 'pct' },
        ],
        rows: productRows.map((p) => [p.sku, p.product, p.color, p.units, p.revenue, p.cost, p.revenue - p.cost, margin(p.revenue, p.cost)]),
      },
      {
        name: 'Por forma de pago',
        columns: [
          { label: 'Forma de pago' },
          { label: 'Moneda' },
          { label: 'Pagos', type: 'number' },
          { label: 'Monto neto', type: 'money' },
          { label: 'Vuelto entregado', type: 'money' },
          { label: 'Equivalente USD', type: 'money' },
          { label: '% del total', type: 'pct' },
        ],
        rows: methodRows.map((m) => [m.name, m.currency === 'ves' ? 'Bs' : 'USD', m.count, m.amount, m.change, m.usd, methodTotal ? m.usd / methodTotal : 0]),
      },
      {
        name: 'Por vendedor',
        columns: [
          { label: 'Vendedor' },
          { label: 'Ventas', type: 'number' },
          { label: 'Unidades', type: 'number' },
          { label: 'Ventas USD', type: 'money' },
          { label: 'Ticket promedio USD', type: 'money' },
          { label: 'Costo USD', type: 'money' },
          { label: 'Utilidad USD', type: 'money' },
          { label: 'Margen', type: 'pct' },
        ],
        rows: sellerRows.map((s) => [s.name, s.sales, s.units, s.revenue, s.sales ? s.revenue / s.sales : 0, s.cost, s.revenue - s.cost, margin(s.revenue, s.cost)]),
      },
      {
        name: 'Detalle de ventas',
        columns: [
          { label: 'Venta' },
          { label: 'Fecha' },
          { label: 'Ubicación' },
          { label: 'Canal' },
          { label: 'Vendedor' },
          { label: 'Cliente' },
          { label: 'Unidades', type: 'number' },
          { label: 'Descuento USD', type: 'money' },
          { label: 'Total USD', type: 'money' },
          { label: 'Tasa', type: 'money' },
          { label: 'Total Bs', type: 'money' },
          { label: 'Costo USD', type: 'money' },
          { label: 'Utilidad USD', type: 'money' },
        ],
        rows: rows.map((s) => {
          const c = s.items.reduce((sum, i) => sum + i.unit_cost_usd * i.quantity, 0);
          return [
            `V-${s.number}`,
            new Date(s.placed_at).toLocaleString('es-VE'),
            locationMap[s.location_id]?.name,
            channelLabel(s.channel),
            staffMap[s.seller_id]?.name,
            s.customer?.name ?? 'Consumidor final',
            s.items.reduce((sum, i) => sum + i.quantity, 0),
            s.discount_usd + s.items.reduce((sum, i) => sum + i.discount_usd, 0),
            s.total_usd,
            s.exchange_rate_ves,
            s.total_ves,
            c,
            s.total_usd - c,
          ];
        }),
      },
    ]);
  };

  return (
    <section className="adm-section erp-section-wide">
      <PageHeader title="Reportes" intro="Ventas confirmadas del período, con costo y margen. Las ventas anuladas no se cuentan.">
        <button type="button" className="adm-btn adm-btn-primary" onClick={download} disabled={rows.length === 0}>
          <Download size={16} /> Exportar a Excel
        </button>
      </PageHeader>

      <div className="adm-toolbar erp-toolbar">
        <div className="erp-report-presets" role="radiogroup" aria-label="Período">
          {PRESETS.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={preset === p.id} className={preset === p.id ? 'is-active' : ''} onClick={() => choosePreset(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <input
          type="date"
          value={range.from}
          max={range.to}
          aria-label="Desde"
          onChange={(e) => {
            setPreset(null);
            setRange({ ...range, from: e.target.value });
          }}
        />
        <input
          type="date"
          value={range.to}
          min={range.from}
          aria-label="Hasta"
          onChange={(e) => {
            setPreset(null);
            setRange({ ...range, to: e.target.value });
          }}
        />
        <LocationSelect locations={locations} value={location} onChange={setLocation} includeAll />
      </div>

      <div className="erp-kpis">
        <Kpi label="Ventas netas" value={money(revenue)} detail={`${int(rows.length)} ventas · ${int(units)} u.`} />
        <Kpi label="Utilidad" value={money(profit)} detail={revenue ? `${pct(margin(revenue, cost))} de margen` : 'Sin ventas'} tone={profit < 0 ? 'danger' : undefined} />
        <Kpi label="Ticket promedio" value={money(rows.length ? revenue / rows.length : 0)} />
        <Kpi label="Descuentos" value={money(discounts)} detail={`Costo ${money(cost)}`} />
      </div>

      <div className="erp-report-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="adm-card adm-table-wrap">
        {tab === 'productos' && (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="erp-num">Unidades</th>
                <th className="erp-num">Ventas</th>
                <th className="erp-num">Costo</th>
                <th className="erp-num">Utilidad</th>
                <th className="erp-num">Margen</th>
              </tr>
            </thead>
            <tbody>
              {productRows.map((p) => (
                <tr key={p.sku + p.product}>
                  <td>
                    <div className="erp-sku-cell">
                      <strong>{p.product}</strong>
                      <span className="adm-muted adm-small">
                        {p.color ? `${p.color} · ` : ''}
                        {p.sku}
                      </span>
                    </div>
                  </td>
                  <td className="erp-num">{int(p.units)}</td>
                  <td className="erp-num">{money(p.revenue)}</td>
                  <td className="erp-num adm-muted">{money(p.cost)}</td>
                  <td className={`erp-num ${p.revenue - p.cost < 0 ? 'erp-text-danger' : ''}`}>{money(p.revenue - p.cost)}</td>
                  <td className="erp-num">{pct(margin(p.revenue, p.cost))}</td>
                </tr>
              ))}
              {productRows.length === 0 && <EmptyRow cols={6} />}
            </tbody>
          </table>
        )}

        {tab === 'pagos' && (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Forma de pago</th>
                <th className="erp-num">Pagos</th>
                <th className="erp-num">Monto neto</th>
                <th className="erp-num">Vuelto entregado</th>
                <th className="erp-num">Equivalente USD</th>
                <th className="erp-num">% del total</th>
              </tr>
            </thead>
            <tbody>
              {methodRows.map((m) => {
                const inCur = (v) => inCurrency(v, m.currency);
                return (
                  <tr key={m.name}>
                    <td><strong>{m.name}</strong></td>
                    <td className="erp-num">{int(m.count)}</td>
                    <td className="erp-num">{inCur(m.amount)}</td>
                    <td className="erp-num adm-muted">{m.change ? inCur(m.change) : '—'}</td>
                    <td className="erp-num">{money(m.usd)}</td>
                    <td className="erp-num">{pct(methodTotal ? m.usd / methodTotal : 0)}</td>
                  </tr>
                );
              })}
              {methodRows.length === 0 && <EmptyRow cols={6} />}
            </tbody>
          </table>
        )}

        {tab === 'vendedores' && (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Vendedor</th>
                <th className="erp-num">Ventas</th>
                <th className="erp-num">Unidades</th>
                <th className="erp-num">Total</th>
                <th className="erp-num">Ticket promedio</th>
                <th className="erp-num">Utilidad</th>
                <th className="erp-num">Margen</th>
              </tr>
            </thead>
            <tbody>
              {sellerRows.map((s) => (
                <tr key={s.name}>
                  <td><strong>{s.name}</strong></td>
                  <td className="erp-num">{int(s.sales)}</td>
                  <td className="erp-num">{int(s.units)}</td>
                  <td className="erp-num">{money(s.revenue)}</td>
                  <td className="erp-num">{money(s.sales ? s.revenue / s.sales : 0)}</td>
                  <td className={`erp-num ${s.revenue - s.cost < 0 ? 'erp-text-danger' : ''}`}>{money(s.revenue - s.cost)}</td>
                  <td className="erp-num">{pct(margin(s.revenue, s.cost))}</td>
                </tr>
              ))}
              {sellerRows.length === 0 && <EmptyRow cols={7} />}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

function EmptyRow({ cols }) {
  return (
    <tr>
      <td colSpan={cols} className="adm-muted">No hay ventas en este período.</td>
    </tr>
  );
}
