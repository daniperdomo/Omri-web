import { useState } from 'react';
import { Alert, Field } from '../ui';
import { useErp } from './context';
import { stockAt } from './selectors';
import { LocationSelect, PageHeader } from './components';
import { LinesFooter, ProductSearch, QtyStepper, RemoveLine, SkuCell } from './LineItems';
import { CHANNELS, bs, money } from './format';

export default function NewSaleSection() {
  const { variants, stock, locations, locationMap, staff, isAdmin, user, rate, confirmSale } = useErp();

  const [sellerId, setSellerId] = useState(user.id);
  const [locationId, setLocationId] = useState(
    user.location_id || locations.find((l) => l.is_active && l.type === 'tienda')?.id || '',
  );
  const [channel, setChannel] = useState('tienda');
  const [lines, setLines] = useState([]);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const seller = staff.find((s) => s.id === sellerId);
  const sellFrom = seller?.location_id || locationId;
  const onHand = (vid) => stockAt(stock, vid, sellFrom);
  const inCart = (vid) => lines.find((l) => l.variantId === vid)?.quantity ?? 0;

  const resetLinesFor = (nextLocation) => {
    if (nextLocation !== sellFrom) setLines([]);
  };

  const changeSeller = (id) => {
    const next = staff.find((s) => s.id === id);
    setSellerId(id);
    resetLinesFor(next?.location_id || locationId);
    if (next?.location_id) setLocationId(next.location_id);
  };

  const changeLocation = (id) => {
    resetLinesFor(id);
    setLocationId(id);
  };

  const addVariant = (v) => {
    setDone('');
    setError('');
    setLines((prev) =>
      prev.some((l) => l.variantId === v.id)
        ? prev.map((l) => (l.variantId === v.id ? { ...l, quantity: Math.min(l.quantity + 1, onHand(v.id)) } : l))
        : [...prev, { variantId: v.id, quantity: 1 }],
    );
  };

  const setQty = (vid, quantity) => setLines((prev) => prev.map((l) => (l.variantId === vid ? { ...l, quantity } : l)));
  const remove = (vid) => setLines((prev) => prev.filter((l) => l.variantId !== vid));

  const rows = lines.map((l) => {
    const v = variants.find((x) => x.id === l.variantId);
    return { ...l, v, subtotal: v.price_usd * l.quantity };
  });
  const units = rows.reduce((s, r) => s + r.quantity, 0);
  const total = rows.reduce((s, r) => s + r.subtotal, 0);

  const submit = () => {
    setError('');
    const result = confirmSale({
      locationId: sellFrom,
      channel,
      sellerId,
      lines: rows.map((r) => ({ variantId: r.variantId, quantity: r.quantity, price: r.v.price_usd })),
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setLines([]);
    setDone(`Venta V-${result.sale.number} registrada por ${money(result.sale.total_usd)} (${bs(result.sale.total_ves)}).`);
  };

  return (
    <section className="adm-section">
      <PageHeader title="Nueva venta" intro="Busca cada producto por nombre o SKU, ajusta la cantidad y confirma." />

      <Alert kind="success" onClose={() => setDone('')}>{done}</Alert>

      <div className="adm-card">
        <div className="adm-form-grid">
          <Field label="Vendedor" help={seller?.location_id ? `El stock sale de ${locationMap[seller.location_id]?.name}.` : undefined}>
            {isAdmin ? (
              <select id="pos-seller" value={sellerId} onChange={(e) => changeSeller(e.target.value)}>
                {staff
                  .filter((s) => s.is_active)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.location_id ? ` · ${locationMap[s.location_id]?.name}` : ''}
                    </option>
                  ))}
              </select>
            ) : (
              <div className="erp-static-field">{user.name}</div>
            )}
          </Field>

          {!seller?.location_id && (
            <Field label="Ubicación" help="Este vendedor no tiene tienda asignada.">
              <LocationSelect id="pos-location" locations={locations} value={locationId} onChange={changeLocation} placeholder="Elige una ubicación" />
            </Field>
          )}

          <Field label="Canal">
            <div className="erp-segmented" role="radiogroup">
              {CHANNELS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={channel === c.value}
                  className={channel === c.value ? 'is-active' : ''}
                  onClick={() => setChannel(c.value)}
                  id={`pos-channel-${c.value}`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </Field>
        </div>
      </div>

      <div className="adm-card erp-lines-card">
        <h2>Productos</h2>
        <ProductSearch variants={variants} availableFor={(vid) => onHand(vid) - inCart(vid)} onPick={addVariant} />

        {rows.length === 0 ? (
          <p className="adm-muted erp-lines-empty">Todavía no hay productos en esta venta.</p>
        ) : (
          <table className="adm-table erp-lines-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="erp-num">Precio</th>
                <th>Cantidad</th>
                <th className="erp-num">Subtotal</th>
                <th aria-label="Quitar" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.variantId}>
                  <td><SkuCell variant={r.v} /></td>
                  <td className="erp-num">{money(r.v.price_usd)}</td>
                  <td>
                    <QtyStepper value={r.quantity} max={onHand(r.variantId)} onChange={(q) => setQty(r.variantId, q)} label={`Cantidad de ${r.v.sku}`} />
                    <div className="adm-muted adm-small">de {onHand(r.variantId)} disp.</div>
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
            ['Artículos', units],
            ['Total Bs.', bs(total * rate)],
            ['Total', money(total)],
          ]}
          error={error}
          onClearError={() => setError('')}
          action="Confirmar venta"
          actionId="pos-confirm"
          onAction={submit}
          disabled={rows.length === 0 || !sellFrom}
        />
      </div>
    </section>
  );
}
