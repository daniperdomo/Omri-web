import { Fragment, useState } from 'react';
import { useErp } from './context';
import { stockAt } from './selectors';
import { LocationSelect, NoLocationsNotice, PageHeader, Pill } from './components';
import { SkuCell } from './LineItems';
import { LOW_STOCK, MOVEMENT_REASONS, dateTime, int, money, who } from './format';
import { syncAvailability } from './inventoryApi';
import AvailabilityStatus from '../AvailabilityStatus';
import { isOutOfSync } from '../utils';
import { Alert } from '../ui';

// v.order = [marca, categoría, producto, variante] según el sort_order del catálogo.
const byCatalogOrder = (a, b) =>
  a.order[0] - b.order[0]
  || a.brand.localeCompare(b.brand, 'es')
  || a.order[1] - b.order[1]
  || a.category.localeCompare(b.category, 'es')
  || a.order[2] - b.order[2]
  || a.product.localeCompare(b.product, 'es')
  || a.order[3] - b.order[3]
  || a.sku.localeCompare(b.sku, 'es');

const uniqueInOrder = (list) => [...new Set(list)];

// Estado del SKU en la web: su propio stock si ya pasó por el inventario; si no, el valor manual del producto.
function WebStatus({ variant, units }) {
  if (!variant.product_active) return <Pill>Oculto</Pill>;
  if (variant.in_stock == null) {
    return <AvailabilityStatus availability={variant.availability} stock={isOutOfSync(variant.availability, units) ? units : null} />;
  }
  const availability = variant.in_stock ? 'disponible' : variant.availability === 'proximamente' ? 'proximamente' : 'agotado';
  return <AvailabilityStatus availability={availability} />;
}

export function StockSection() {
  const { variants: allVariants, stock, locations, isAdmin, refreshInventory } = useErp();
  const variants = [...allVariants].sort(byCatalogOrder);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const productUnits = {};
  const productAvailability = {};
  for (const v of allVariants) {
    productUnits[v.product_id] = (productUnits[v.product_id] ?? 0) + stockAt(stock, v.id, 'all');
    productAvailability[v.product_id] = v.availability;
  }
  const pending = Object.keys(productUnits).filter((id) => isOutOfSync(productAvailability[id], productUnits[id])).length;

  const sync = async () => {
    const ok = window.confirm(
      'La web mostrará Disponible solo en los productos con stock y Agotado en el resto (Próximamente se respeta).\n\n¿Sincronizar ahora?',
    );
    if (!ok) return;
    setSyncing(true);
    setError('');
    const result = await syncAvailability();
    if (result.ok) await refreshInventory();
    setSyncing(false);
    if (!result.ok) setError(result.error);
    else setNotice(result.changed === 0 ? 'La web ya estaba al día.' : `Disponibilidad actualizada en ${result.changed} ${result.changed === 1 ? 'producto' : 'productos'}.`);
  };
  const [search, setSearch] = useState('');
  const [brand, setBrand] = useState('all');
  const [category, setCategory] = useState('all');
  const [location, setLocation] = useState('all');
  const [onlyLow, setOnlyLow] = useState(false);

  const activeLocations = locations.filter((l) => l.is_active);
  const columns = location === 'all' ? activeLocations : activeLocations.filter((l) => l.id === location);
  const brands = uniqueInOrder(variants.map((v) => v.brand));
  const categories = uniqueInOrder(variants.filter((v) => brand === 'all' || v.brand === brand).map((v) => v.category));

  const changeBrand = (next) => {
    setBrand(next);
    if (next !== 'all' && category !== 'all' && !variants.some((v) => v.brand === next && v.category === category)) {
      setCategory('all');
    }
  };

  const term = search.trim().toLowerCase();
  const rows = variants.filter((v) => {
    if (brand !== 'all' && v.brand !== brand) return false;
    if (category !== 'all' && v.category !== category) return false;
    if (term && !v.product.toLowerCase().includes(term) && !v.sku.toLowerCase().includes(term) && !v.category.toLowerCase().includes(term)) return false;
    if (onlyLow && stockAt(stock, v.id, location) > LOW_STOCK) return false;
    return true;
  });

  const colCount = 2 + columns.length + (location === 'all' ? 1 : 0) + (isAdmin ? 2 : 0);

  const totals = columns.map((l) => rows.reduce((s, v) => s + (stock[v.id]?.[l.id] ?? 0), 0));
  const grandTotal = rows.reduce((s, v) => s + stockAt(stock, v.id, location), 0);
  const grandValue = rows.reduce((s, v) => s + stockAt(stock, v.id, location) * v.avg_cost_usd, 0);

  return (
    <section className="adm-section erp-section-wide">
      <PageHeader
        title="Existencias"
        intro="Stock por SKU y ubicación. En la web, un producto pasa a Disponible cuando tiene stock en cualquier ubicación y a Agotado cuando se queda en 0."
      >
        {isAdmin && (
          <>
            <a href="#transferencias" className="adm-btn adm-btn-secondary">Transferir</a>
            <a href="#ajustes-inventario" className="adm-btn adm-btn-secondary">Ajustar</a>
            <a href="#entradas" className="adm-btn adm-btn-primary">+ Entrada de mercancía</a>
          </>
        )}
      </PageHeader>

      <NoLocationsNotice locations={locations} />
      <Alert kind="success" onClose={() => setNotice('')}>{notice}</Alert>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {isAdmin && pending > 0 && (
        <div className="erp-demo-notice erp-sync-notice">
          <span>
            <strong>
              {pending === 1 ? '1 producto' : `${pending} productos`} con disponibilidad puesta a mano.
            </strong>{' '}
            La web no coincide con el stock. Sincroniza cuando termines de cargar el inventario.
          </span>
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-small" onClick={sync} disabled={syncing}>
            {syncing ? 'Sincronizando…' : 'Sincronizar con la web'}
          </button>
        </div>
      )}

      <div className="adm-toolbar erp-toolbar">
        <input type="search" placeholder="Buscar producto o SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select id="stock-brand" value={brand} onChange={(e) => changeBrand(e.target.value)}>
          <option value="all">Todas las marcas</option>
          {brands.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
        <select id="stock-category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">Todas las categorías</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <LocationSelect locations={locations} value={location} onChange={setLocation} includeAll />
        <label className="adm-checkbox erp-inline-check">
          <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} />
          <span>Solo stock bajo</span>
        </label>
      </div>

      <div className="adm-card adm-table-wrap">
        <table className="adm-table erp-stock-table">
          <thead>
            <tr>
              <th>SKU</th>
              {columns.map((l) => (
                <th key={l.id} className="erp-num">{l.name}</th>
              ))}
              {location === 'all' && <th className="erp-num erp-col-total">Total</th>}
              {isAdmin && <th className="erp-num">Costo prom.</th>}
              {isAdmin && <th className="erp-num">Valor</th>}
              <th>Web</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((v, index) => {
              const total = stockAt(stock, v.id, 'all');
              const scoped = stockAt(stock, v.id, location);
              const previous = rows[index - 1];
              const newBrand = !previous || previous.brand !== v.brand;
              const newCategory = newBrand || previous.category !== v.category;
              return (
                <Fragment key={v.id}>
                  {newBrand && (
                    <tr className="erp-group-brand">
                      <td colSpan={colCount}>{v.brand}</td>
                    </tr>
                  )}
                  {newCategory && (
                    <tr className="erp-group-category">
                      <td colSpan={colCount}>{v.category}</td>
                    </tr>
                  )}
                <tr>
                  <td className="erp-sku">{v.sku}</td>
                  {columns.map((l) => {
                    const q = stock[v.id]?.[l.id] ?? 0;
                    return (
                      <td key={l.id} className={`erp-num ${q === 0 ? 'erp-zero' : q <= 1 ? 'erp-text-danger' : ''}`}>{q}</td>
                    );
                  })}
                  {location === 'all' && <td className="erp-num erp-col-total"><strong>{total}</strong></td>}
                  {isAdmin && <td className="erp-num adm-muted">{money(v.avg_cost_usd)}</td>}
                  {isAdmin && <td className="erp-num">{money(scoped * v.avg_cost_usd)}</td>}
                  <td><WebStatus variant={v} units={productUnits[v.product_id]} /></td>
                </tr>
                </Fragment>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={20} className="adm-muted">No hay productos con esos filtros.</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td>Totales</td>
              {totals.map((t, i) => (
                <td key={columns[i].id} className="erp-num">{int(t)}</td>
              ))}
              {location === 'all' && <td className="erp-num erp-col-total">{int(grandTotal)}</td>}
              {isAdmin && <td />}
              {isAdmin && <td className="erp-num">{money(grandValue)}</td>}
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

export function MovementsSection() {
  const { movements, variantMap, locationMap, locations } = useErp();
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('all');
  const [reason, setReason] = useState('all');

  const term = search.trim().toLowerCase();
  const rows = movements.filter((m) => {
    const v = variantMap[m.variant_id];
    if (location !== 'all' && m.location_id !== location) return false;
    if (reason !== 'all' && m.reason !== reason) return false;
    if (term && !v.sku.toLowerCase().includes(term) && !v.product.toLowerCase().includes(term) && !m.reference.toLowerCase().includes(term)) return false;
    return true;
  });

  return (
    <section className="adm-section erp-section-wide">
      <PageHeader
        title="Movimientos"
        intro="Registro de cada unidad que entra o sale; nada se edita ni se borra. Se muestran los 500 más recientes."
      />

      <div className="adm-toolbar erp-toolbar">
        <input type="search" placeholder="Buscar SKU, producto o referencia" value={search} onChange={(e) => setSearch(e.target.value)} />
        <LocationSelect locations={locations} value={location} onChange={setLocation} includeAll />
        <select value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="all">Todos los tipos</option>
          {Object.entries(MOVEMENT_REASONS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      <div className="adm-card adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Producto</th>
              <th>Ubicación</th>
              <th>Tipo</th>
              <th className="erp-num">Cantidad</th>
              <th>Referencia</th>
              <th>Usuario</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="adm-muted">{dateTime(m.created_at)}</td>
                <td><SkuCell variant={variantMap[m.variant_id]} /></td>
                <td>{locationMap[m.location_id]?.name}</td>
                <td><span className={`erp-tag erp-reason-${m.reason}`}>{MOVEMENT_REASONS[m.reason]}</span></td>
                <td className={`erp-num ${m.delta > 0 ? 'erp-text-success' : 'erp-text-danger'}`}>
                  <strong>{m.delta > 0 ? `+${m.delta}` : m.delta}</strong>
                </td>
                <td><code>{m.reference}</code></td>
                <td title={m.created_by_email ?? undefined}>{who(m.created_by_email)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="adm-muted">Sin movimientos.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
