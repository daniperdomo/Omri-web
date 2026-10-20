import { useState } from 'react';
import { Alert, Field } from '../ui';
import { useErp } from './context';
import { stockAt, variantLabel } from './selectors';
import { LocationSelect, NoLocationsNotice, PageHeader } from './components';
import { LinesFooter, ProductSearch, QtyStepper, RemoveLine, SkuCell } from './LineItems';
import { ADJUSTMENT_REASONS, bs, dateTime, money, who } from './format';

const toNumber = (text) => Number(String(text ?? '').replace(',', '.'));
const signed = (n) => (n > 0 ? `+${n}` : String(n));

const defaultLocation = (locations, type) => {
  const active = locations.filter((l) => l.is_active);
  return (active.find((l) => l.type === type) ?? active[0])?.id ?? '';
};

function Registrar({ email }) {
  return <span title={email ?? undefined}>{who(email)}</span>;
}

function DocLines({ lines, variantMap, withCost }) {
  return (
    <div className="erp-doc-lines">
      {lines.map((l, idx) => {
        const v = variantMap[l.variant_id];
        return (
          <span key={idx} className="adm-chip" title={v ? variantLabel(v) : undefined}>
            {v?.sku ?? '—'} × {l.quantity}
            {withCost && <span className="adm-muted"> @ {money(l.unit_cost_usd)}</span>}
          </span>
        );
      })}
    </div>
  );
}

function Segmented({ options, value, onChange }) {
  return (
    <div className="erp-segmented" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'is-active' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// Líneas con un producto por fila: añadir desde el buscador suma 1 si ya estaba.
function useLines(makeLine) {
  const [lines, setLines] = useState([]);
  const add = (v, max = Infinity) =>
    setLines((prev) =>
      prev.some((l) => l.variantId === v.id)
        ? prev.map((l) => (l.variantId === v.id && 'quantity' in l ? { ...l, quantity: Math.min(l.quantity + 1, max) } : l))
        : [...prev, makeLine(v)],
    );
  const update = (vid, patch) => setLines((prev) => prev.map((l) => (l.variantId === vid ? { ...l, ...patch } : l)));
  const remove = (vid) => setLines((prev) => prev.filter((l) => l.variantId !== vid));
  return { lines, setLines, add, update, remove };
}

// -----------------------------------------------------------------------------
// Entradas de mercancía
// -----------------------------------------------------------------------------
export function EntriesSection() {
  const { entries, variants, variantMap, stock, locations, locationMap, rate, addEntry } = useErp();
  const [locationId, setLocationId] = useState(() => defaultLocation(locations, 'almacen'));
  const [supplier, setSupplier] = useState('');
  const [currency, setCurrency] = useState('usd');
  const [entryRate, setEntryRate] = useState(rate ? String(rate) : '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const rateNum = toNumber(entryRate);
  const defaultCost = (v) => String(Math.round((currency === 'usd' ? v.avg_cost_usd : v.avg_cost_usd * rateNum) * 100) / 100);
  const { lines, setLines, add, update, remove } = useLines((v) => ({ variantId: v.id, quantity: 1, cost: defaultCost(v) }));

  const costUsd = (l) => (currency === 'usd' ? toNumber(l.cost) : rateNum > 0 ? toNumber(l.cost) / rateNum : 0);
  const rows = lines.map((l) => ({ ...l, v: variantMap[l.variantId], subtotal: (costUsd(l) || 0) * l.quantity }));
  const units = rows.reduce((s, r) => s + r.quantity, 0);
  const total = rows.reduce((s, r) => s + r.subtotal, 0);
  const currencySymbol = currency === 'usd' ? '$' : 'Bs.';

  const changeCurrency = (next) => {
    if (next === currency) return;
    const conversion = rateNum > 0 ? rateNum : rate;
    if (next === 'ves' && !(rateNum > 0) && rate) setEntryRate(String(rate));
    if (conversion > 0) {
      const factor = next === 'ves' ? conversion : 1 / conversion;
      setLines((prev) => prev.map((l) => (l.cost === '' ? l : { ...l, cost: String(Math.round(toNumber(l.cost) * factor * 100) / 100) })));
    }
    setCurrency(next);
  };

  const submit = async () => {
    setError('');
    if (currency === 'ves' && !(rateNum > 0)) {
      setError('Indica la tasa para convertir el costo a USD.');
      return;
    }
    if (rows.some((r) => r.cost === '' || !(toNumber(r.cost) >= 0))) {
      setError('Hay un costo vacío o inválido.');
      return;
    }
    setBusy(true);
    const result = await addEntry({
      locationId,
      supplier: supplier.trim(),
      currency,
      exchangeRate: rateNum,
      lines: rows.map((r) => ({ variantId: r.variantId, quantity: r.quantity, cost: toNumber(r.cost) })),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNotice(`Entrada E-${result.number} registrada. Stock y costo promedio actualizados.`);
    setLines([]);
    setSupplier('');
  };

  return (
    <section className="adm-section">
      <PageHeader title="Entradas de mercancía" intro="Cada entrada suma stock en una ubicación y recalcula el costo promedio del SKU (global para toda la empresa)." />

      <NoLocationsNotice locations={locations} />
      <Alert kind="success" onClose={() => setNotice('')}>{notice}</Alert>

      <div className="adm-card">
        <div className="adm-form-grid">
          <Field label="Ubicación que recibe">
            <LocationSelect locations={locations} value={locationId} onChange={setLocationId} placeholder="Elige una ubicación" />
          </Field>
          <Field label="Proveedor (opcional)">
            <input type="text" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="ej. Distribuidora Casio VE" />
          </Field>
          <Field label="Moneda del costo">
            <Segmented
              options={[
                { value: 'usd', label: 'USD' },
                { value: 'ves', label: 'Bolívares' },
              ]}
              value={currency}
              onChange={changeCurrency}
            />
          </Field>
          {currency === 'ves' && (
            <Field label="Tasa (Bs. por USD)" help={rate ? 'Por defecto, la última tasa registrada.' : 'Todavía no hay tasas registradas.'}>
              <input type="text" inputMode="decimal" value={entryRate} onChange={(e) => setEntryRate(e.target.value)} />
            </Field>
          )}
        </div>
      </div>

      <div className="adm-card erp-lines-card">
        <h2>Productos</h2>
        <ProductSearch
          variants={variants}
          requireStock={false}
          availableFor={(vid) => (locationId ? stockAt(stock, vid, locationId) : 0)}
          detail={(v) => `Costo prom. ${money(v.avg_cost_usd)}`}
          onPick={(v) => {
            setNotice('');
            setError('');
            add(v);
          }}
        />

        {rows.length === 0 ? (
          <p className="adm-muted erp-lines-empty">Todavía no hay productos en esta entrada.</p>
        ) : (
          <table className="adm-table erp-lines-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Cantidad</th>
                <th>Costo unitario</th>
                <th className="erp-num">Subtotal</th>
                <th aria-label="Quitar" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.variantId}>
                  <td><SkuCell variant={r.v} /></td>
                  <td>
                    <QtyStepper value={r.quantity} onChange={(quantity) => update(r.variantId, { quantity })} label={`Cantidad de ${r.v.sku}`} />
                  </td>
                  <td>
                    <label className="erp-money-input">
                      <span>{currencySymbol}</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0,00"
                        value={r.cost}
                        onChange={(e) => update(r.variantId, { cost: e.target.value })}
                        aria-label={`Costo unitario de ${r.v.sku}`}
                      />
                    </label>
                    <div className="adm-muted adm-small">Prom. actual {money(r.v.avg_cost_usd)}</div>
                  </td>
                  <td className="erp-num"><strong>{money(r.subtotal)}</strong></td>
                  <td className="adm-table-actions"><RemoveLine sku={r.v.sku} onClick={() => remove(r.variantId)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <LinesFooter
          totals={[
            ['Unidades', units],
            ...(currency === 'ves' ? [['Total Bs.', bs(total * rateNum)]] : []),
            ['Costo total', money(total)],
          ]}
          error={error}
          onClearError={() => setError('')}
          action={busy ? 'Registrando…' : 'Registrar entrada'}
          onAction={submit}
          disabled={busy || rows.length === 0 || !locationId}
        />
      </div>

      <div className="adm-card adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Nº</th>
              <th>Fecha</th>
              <th>Ubicación</th>
              <th>Proveedor</th>
              <th>Productos</th>
              <th className="erp-num">Unidades</th>
              <th className="erp-num">Costo total</th>
              <th>Registró</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td><strong>E-{e.number}</strong></td>
                <td className="adm-muted">{dateTime(e.created_at)}</td>
                <td>{locationMap[e.location_id]?.name}</td>
                <td>{e.supplier || <span className="adm-muted">—</span>}</td>
                <td><DocLines lines={e.lines} variantMap={variantMap} withCost /></td>
                <td className="erp-num">{e.lines.reduce((s, l) => s + l.quantity, 0)}</td>
                <td className="erp-num">{money(e.lines.reduce((s, l) => s + l.quantity * l.unit_cost_usd, 0))}</td>
                <td><Registrar email={e.created_by_email} /></td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={8} className="adm-muted">Todavía no hay entradas.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// -----------------------------------------------------------------------------
// Transferencias
// -----------------------------------------------------------------------------
export function TransfersSection() {
  const { transfers, variants, variantMap, stock, locations, locationMap, addTransfer } = useErp();
  const [fromId, setFromId] = useState(() => defaultLocation(locations, 'almacen'));
  const [toId, setToId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const { lines, setLines, add, update, remove } = useLines((v) => ({ variantId: v.id, quantity: 1 }));

  const atOrigin = (vid) => (fromId ? stockAt(stock, vid, fromId) : 0);
  const listed = (vid) => lines.find((l) => l.variantId === vid)?.quantity ?? 0;
  const rows = lines.map((l) => ({ ...l, v: variantMap[l.variantId] }));
  const units = rows.reduce((s, r) => s + r.quantity, 0);

  const changeOrigin = (id) => {
    if (id !== fromId) setLines([]);
    setFromId(id);
    if (id === toId) setToId('');
  };

  const submit = async () => {
    setError('');
    setBusy(true);
    const result = await addTransfer({ fromId, toId, lines: rows.map((r) => ({ variantId: r.variantId, quantity: r.quantity })) });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNotice(`Transferencia T-${result.number} registrada.`);
    setLines([]);
  };

  return (
    <section className="adm-section">
      <PageHeader title="Transferencias" intro="Mueve mercancía entre tiendas y almacenes. Genera una salida en el origen y una entrada en el destino." />

      <NoLocationsNotice locations={locations} />
      <Alert kind="success" onClose={() => setNotice('')}>{notice}</Alert>

      <div className="adm-card">
        <div className="adm-form-grid">
          <Field label="Origen" help={rows.length > 0 ? 'Cambiar el origen vacía la lista de productos.' : undefined}>
            <LocationSelect locations={locations} value={fromId} onChange={changeOrigin} placeholder="Elige el origen" />
          </Field>
          <Field label="Destino">
            <LocationSelect locations={locations.filter((l) => l.id !== fromId)} value={toId} onChange={setToId} placeholder="Elige el destino" />
          </Field>
        </div>
      </div>

      <div className="adm-card erp-lines-card">
        <h2>Productos</h2>
        <ProductSearch
          variants={variants}
          availableFor={(vid) => atOrigin(vid) - listed(vid)}
          onPick={(v) => {
            setNotice('');
            setError('');
            add(v, atOrigin(v.id));
          }}
        />

        {rows.length === 0 ? (
          <p className="adm-muted erp-lines-empty">Todavía no hay productos en esta transferencia.</p>
        ) : (
          <table className="adm-table erp-lines-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Cantidad</th>
                <th className="erp-num">Queda en origen</th>
                <th className="erp-num">Llega a destino</th>
                <th aria-label="Quitar" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.variantId}>
                  <td><SkuCell variant={r.v} /></td>
                  <td>
                    <QtyStepper value={r.quantity} max={atOrigin(r.variantId)} onChange={(quantity) => update(r.variantId, { quantity })} label={`Cantidad de ${r.v.sku}`} />
                    <div className="adm-muted adm-small">de {atOrigin(r.variantId)} disp.</div>
                  </td>
                  <td className="erp-num">{atOrigin(r.variantId) - r.quantity}</td>
                  <td className="erp-num">{toId ? stockAt(stock, r.variantId, toId) + r.quantity : <span className="adm-muted">—</span>}</td>
                  <td className="adm-table-actions"><RemoveLine sku={r.v.sku} onClick={() => remove(r.variantId)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <LinesFooter
          totals={[
            ['Productos', rows.length],
            ['Unidades', units],
          ]}
          error={error}
          onClearError={() => setError('')}
          action={busy ? 'Registrando…' : 'Registrar transferencia'}
          onAction={submit}
          disabled={busy || rows.length === 0 || !fromId || !toId}
        />
      </div>

      <div className="adm-card adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Nº</th>
              <th>Fecha</th>
              <th>Origen → Destino</th>
              <th>Productos</th>
              <th className="erp-num">Unidades</th>
              <th>Registró</th>
            </tr>
          </thead>
          <tbody>
            {transfers.map((t) => (
              <tr key={t.id}>
                <td><strong>T-{t.number}</strong></td>
                <td className="adm-muted">{dateTime(t.created_at)}</td>
                <td>{locationMap[t.from_location_id]?.name} → {locationMap[t.to_location_id]?.name}</td>
                <td><DocLines lines={t.lines} variantMap={variantMap} /></td>
                <td className="erp-num">{t.lines.reduce((s, l) => s + l.quantity, 0)}</td>
                <td><Registrar email={t.created_by_email} /></td>
              </tr>
            ))}
            {transfers.length === 0 && (
              <tr>
                <td colSpan={6} className="adm-muted">Todavía no hay transferencias.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// -----------------------------------------------------------------------------
// Ajustes (conteo físico, merma, pérdida). También sirve para la carga inicial.
// -----------------------------------------------------------------------------
export function AdjustmentsSection() {
  const { adjustments, variants, variantMap, stock, locations, locationMap, addAdjustment } = useErp();
  const [locationId, setLocationId] = useState(() => defaultLocation(locations, 'almacen'));
  const [reason, setReason] = useState('conteo');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const current = (vid) => (locationId ? stockAt(stock, vid, locationId) : 0);
  const { lines, setLines, update, remove } = useLines((v) => ({ variantId: v.id, counted: current(v.id) }));
  const rows = lines.map((l) => ({ ...l, v: variantMap[l.variantId], diff: l.counted - current(l.variantId) }));
  const net = rows.reduce((s, r) => s + r.diff, 0);

  const pick = (v) => {
    setNotice('');
    setError('');
    if (!lines.some((l) => l.variantId === v.id)) setLines((prev) => [...prev, { variantId: v.id, counted: current(v.id) }]);
  };

  const changeLocation = (id) => {
    if (id !== locationId) setLines([]);
    setLocationId(id);
  };

  const submit = async () => {
    setError('');
    const changed = rows.filter((r) => r.diff !== 0);
    if (changed.length === 0) {
      setError('Las cantidades contadas coinciden con el sistema: no hay nada que ajustar.');
      return;
    }
    setBusy(true);
    const result = await addAdjustment({
      locationId,
      reason,
      lines: changed.map((r) => ({ variantId: r.variantId, counted: r.counted })),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNotice(`Ajuste A-${result.number} registrado (${result.lines} ${result.lines === 1 ? 'producto' : 'productos'}).`);
    setLines([]);
  };

  const history = adjustments.flatMap((a) => a.lines.map((l) => ({ ...l, adjustment: a })));

  return (
    <section className="adm-section">
      <PageHeader title="Ajustes de inventario" intro="Corrige el stock cuando el conteo físico no coincide, o registra mermas y pérdidas. El conteo inicial de cada tienda también se carga aquí." />

      <NoLocationsNotice locations={locations} />
      <Alert kind="success" onClose={() => setNotice('')}>{notice}</Alert>

      <div className="adm-card">
        <div className="adm-form-grid">
          <Field label="Ubicación" help={rows.length > 0 ? 'Cambiar la ubicación vacía la lista de productos.' : undefined}>
            <LocationSelect locations={locations} value={locationId} onChange={changeLocation} placeholder="Elige una ubicación" />
          </Field>
          <Field label="Motivo">
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {ADJUSTMENT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      <div className="adm-card erp-lines-card">
        <h2>Productos</h2>
        <ProductSearch variants={variants} requireStock={false} availableFor={current} detail={() => null} onPick={pick} />

        {rows.length === 0 ? (
          <p className="adm-muted erp-lines-empty">Todavía no hay productos en este ajuste.</p>
        ) : (
          <table className="adm-table erp-lines-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="erp-num">En sistema</th>
                <th>Contado</th>
                <th className="erp-num">Diferencia</th>
                <th aria-label="Quitar" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.variantId}>
                  <td><SkuCell variant={r.v} /></td>
                  <td className="erp-num">{current(r.variantId)}</td>
                  <td>
                    <QtyStepper value={r.counted} min={0} onChange={(counted) => update(r.variantId, { counted })} label={`Cantidad contada de ${r.v.sku}`} />
                  </td>
                  <td className={`erp-num ${r.diff > 0 ? 'erp-text-success' : r.diff < 0 ? 'erp-text-danger' : 'adm-muted'}`}>
                    <strong>{r.diff === 0 ? '0' : signed(r.diff)}</strong>
                  </td>
                  <td className="adm-table-actions"><RemoveLine sku={r.v.sku} onClick={() => remove(r.variantId)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <LinesFooter
          totals={[
            ['Productos', rows.length],
            ['Diferencia neta', `${signed(net)} u.`],
          ]}
          error={error}
          onClearError={() => setError('')}
          action={busy ? 'Registrando…' : 'Registrar ajuste'}
          onAction={submit}
          disabled={busy || rows.length === 0 || !locationId}
        />
      </div>

      <div className="adm-card adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Nº</th>
              <th>Fecha</th>
              <th>Ubicación</th>
              <th>Producto</th>
              <th className="erp-num">Antes</th>
              <th className="erp-num">Después</th>
              <th className="erp-num">Dif.</th>
              <th>Motivo</th>
              <th>Registró</th>
            </tr>
          </thead>
          <tbody>
            {history.map(({ adjustment: a, ...l }) => {
              const d = l.new_qty - l.previous_qty;
              return (
                <tr key={`${a.id}-${l.variant_id}`}>
                  <td><strong>A-{a.number}</strong></td>
                  <td className="adm-muted">{dateTime(a.created_at)}</td>
                  <td>{locationMap[a.location_id]?.name}</td>
                  <td><SkuCell variant={variantMap[l.variant_id]} /></td>
                  <td className="erp-num">{l.previous_qty}</td>
                  <td className="erp-num">{l.new_qty}</td>
                  <td className={`erp-num ${d > 0 ? 'erp-text-success' : 'erp-text-danger'}`}><strong>{signed(d)}</strong></td>
                  <td>{ADJUSTMENT_REASONS.find((r) => r.value === a.reason)?.label}</td>
                  <td><Registrar email={a.created_by_email} /></td>
                </tr>
              );
            })}
            {history.length === 0 && (
              <tr>
                <td colSpan={9} className="adm-muted">Todavía no hay ajustes.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
