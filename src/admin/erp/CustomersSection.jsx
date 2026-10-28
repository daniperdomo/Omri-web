import { Fragment, useCallback, useEffect, useState } from 'react';
import { Alert } from '../ui';
import { describeError } from '../utils';
import { useErp } from './context';
import { PageHeader, Pill } from './components';
import CustomerForm from './CustomerForm';
import { searchCustomers } from './salesApi';
import { dateTime, formatDoc, money } from './format';

const LIMIT = 200;

export default function CustomersSection() {
  const { sales, locationMap } = useErp();
  const [term, setTerm] = useState('');
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async (text) => {
    try {
      setRows(await searchCustomers(text, LIMIT));
      setError('');
    } catch (err) {
      setError(describeError(err));
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => load(term), 200);
    return () => clearTimeout(id);
  }, [term, load]);

  // Compras de cada cliente entre las ventas cargadas en el panel (las más recientes).
  const purchasesOf = (id) => sales.filter((s) => s.customer?.id === id && s.status === 'confirmada');

  return (
    <section className="adm-section erp-section-wide">
      <PageHeader title="Clientes" intro="Se crean desde la caja al asignar el cliente de una venta, o aquí.">
        {!editing && (
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing({})}>
            + Nuevo cliente
          </button>
        )}
      </PageHeader>

      <Alert kind="success" onClose={() => setNotice('')}>{notice}</Alert>

      {editing && (
        <div className="adm-card">
          <div className="adm-card-header"><h2>{editing.id ? 'Editar cliente' : 'Nuevo cliente'}</h2></div>
          <CustomerForm
            key={editing.id ?? 'new'}
            initial={editing}
            onSaved={(c) => {
              setEditing(null);
              setNotice(`Cliente ${c.name} guardado.`);
              load(term);
            }}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}

      <div className="adm-toolbar erp-toolbar">
        <input type="search" placeholder="Buscar por documento, nombre o teléfono" value={term} onChange={(e) => setTerm(e.target.value)} />
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>

      <div className="adm-card adm-table-wrap">
        {rows.length === 0 ? (
          <p className="adm-muted">{term.trim() ? 'Ningún cliente coincide con la búsqueda.' : 'Todavía no hay clientes.'}</p>
        ) : (
          <table className="adm-table erp-table-click">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Teléfono</th>
                <th>Correo</th>
                <th className="erp-num">Compras</th>
                <th className="erp-num">Total</th>
                <th>Última compra</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const bought = purchasesOf(c.id);
                const open = openId === c.id;
                return (
                  <Fragment key={c.id}>
                    <tr className={open ? 'is-open' : ''} onClick={() => setOpenId(open ? null : c.id)}>
                      <td>
                        <div className="erp-customer-cell">
                          <strong>{c.name}</strong>
                          <span>{formatDoc(c)}</span>
                        </div>
                      </td>
                      <td>{c.phone || <span className="adm-muted">—</span>}</td>
                      <td>{c.email || <span className="adm-muted">—</span>}</td>
                      <td className="erp-num">{bought.length}</td>
                      <td className="erp-num"><strong>{money(bought.reduce((sum, s) => sum + s.total_usd, 0))}</strong></td>
                      <td className="adm-muted">{bought[0] ? dateTime(bought[0].placed_at) : '—'}</td>
                      <td className="adm-table-actions">
                        <button
                          type="button"
                          className="adm-btn adm-btn-small"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditing({ ...c });
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          Editar
                        </button>
                      </td>
                    </tr>
                    {open && (
                      <tr className="erp-detail-row">
                        <td colSpan={7}>
                          <div className="erp-detail">
                            {bought.length === 0 ? (
                              <p className="adm-muted">Sin compras registradas.</p>
                            ) : (
                              <table className="erp-detail-table">
                                <thead>
                                  <tr>
                                    <th>Venta</th>
                                    <th>Fecha</th>
                                    <th>Ubicación</th>
                                    <th>Productos</th>
                                    <th className="erp-num">Total</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {bought.map((s) => (
                                    <tr key={s.id}>
                                      <td><strong>V-{s.number}</strong></td>
                                      <td className="adm-muted">{dateTime(s.placed_at)}</td>
                                      <td>{locationMap[s.location_id]?.name}</td>
                                      <td>{s.items.map((i) => `${i.quantity}× ${i.product}`).join(', ')}</td>
                                      <td className="erp-num">{money(s.total_usd)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                            <div className="erp-detail-side">
                              <div><span className="adm-muted">Cliente desde</span> {dateTime(c.created_at)}</div>
                              {bought.length > 0 && <Pill tone="success">{bought.length} compra{bought.length === 1 ? '' : 's'}</Pill>}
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
      {rows.length === LIMIT && <p className="adm-muted adm-small">Se muestran los primeros {LIMIT}. Usa el buscador para encontrar a los demás.</p>}
    </section>
  );
}
