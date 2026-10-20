import { useState } from 'react';
import { Alert, CheckboxField, Field } from '../ui';
import { useErp } from './context';
import { PageHeader, Pill } from './components';
import { int, money } from './format';

const LOCATION_TYPES = [
  { value: 'tienda', label: 'Tienda' },
  { value: 'almacen', label: 'Almacén' },
];

export function LocationsSection() {
  const { locations, stock, variants, saveLocation } = useErp();
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const unitsAt = (id) => variants.reduce((s, v) => s + (stock[v.id]?.[id] ?? 0), 0);
  const valueAt = (id) => variants.reduce((s, v) => s + (stock[v.id]?.[id] ?? 0) * v.avg_cost_usd, 0);

  const submit = async () => {
    setBusy(true);
    const result = await saveLocation(editing);
    setBusy(false);
    if (!result.ok) setError(result.error);
    else {
      setEditing(null);
      setError('');
    }
  };

  return (
    <section className="adm-section">
      <PageHeader title="Ubicaciones" intro="Tiendas y almacenes donde se guarda mercancía. Una ubicación no se borra: se desactiva, y solo cuando ya no tiene stock.">
        {!editing && (
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing({ name: '', type: 'tienda' })}>
            + Nueva ubicación
          </button>
        )}
      </PageHeader>

      {editing && (
        <div className="adm-card">
          <div className="adm-card-header"><h2>{editing.id ? 'Editar ubicación' : 'Nueva ubicación'}</h2></div>
          <div className="adm-form-grid">
            <Field label="Nombre">
              <input type="text" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </Field>
            <Field label="Tipo">
              <select value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value })}>
                {LOCATION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </Field>
            {editing.id && (
              <CheckboxField label="Activa" checked={editing.is_active} onChange={(is_active) => setEditing({ ...editing, is_active })} />
            )}
          </div>
          <Alert onClose={() => setError('')}>{error}</Alert>
          <div className="adm-form-actions">
            <button type="button" className="adm-btn adm-btn-primary" onClick={submit} disabled={busy}>
              {busy ? 'Guardando…' : 'Guardar'}
            </button>
            <button type="button" className="adm-btn adm-btn-secondary" onClick={() => { setEditing(null); setError(''); }}>Cancelar</button>
          </div>
        </div>
      )}

      <div className="adm-card adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Tipo</th>
              <th className="erp-num">Unidades</th>
              <th className="erp-num">Valor (costo)</th>
              <th>Estado</th>
              <th aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {locations.map((l) => (
              <tr key={l.id} className={l.is_active ? '' : 'adm-row-inactive'}>
                <td><strong>{l.name}</strong></td>
                <td>{LOCATION_TYPES.find((t) => t.value === l.type)?.label}</td>
                <td className="erp-num">{int(unitsAt(l.id))}</td>
                <td className="erp-num">{money(valueAt(l.id))}</td>
                <td>{l.is_active ? <Pill tone="success">Activa</Pill> : <Pill>Inactiva</Pill>}</td>
                <td className="adm-table-actions">
                  <button type="button" className="adm-btn adm-btn-small" onClick={() => setEditing({ ...l })}>Editar</button>
                </td>
              </tr>
            ))}
            {locations.length === 0 && (
              <tr>
                <td colSpan={6} className="adm-muted">Todavía no hay ubicaciones. Crea la primera con «+ Nueva ubicación».</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function UsersSection() {
  const { staff, locations, locationMap, saveStaff } = useErp();
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const stores = locations.filter((l) => l.is_active && l.type === 'tienda');

  const submit = () => {
    const result = saveStaff(editing);
    if (!result.ok) setError(result.error);
    else {
      setEditing(null);
      setError('');
    }
  };

  return (
    <section className="adm-section">
      <PageHeader title="Usuarios" intro="Quién entra al panel. El administrador ve todo; el vendedor solo vende en su tienda, consulta existencias y no ve costos ni utilidad.">
        {!editing && (
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing({ name: '', email: '', role: 'vendedor', location_id: stores[0]?.id ?? '' })}>
            + Nuevo usuario
          </button>
        )}
      </PageHeader>

      <Alert kind="info">
        Prototipo: al conectar la base de datos, crear un usuario enviará una invitación por correo (Supabase Auth).
      </Alert>

      {editing && (
        <div className="adm-card">
          <div className="adm-card-header"><h2>{editing.id ? 'Editar usuario' : 'Nuevo usuario'}</h2></div>
          <div className="adm-form-grid">
            <Field label="Nombre">
              <input type="text" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </Field>
            <Field label="Correo">
              <input type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} />
            </Field>
            <Field label="Rol">
              <select value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value })}>
                <option value="vendedor">Vendedor</option>
                <option value="admin">Administrador</option>
              </select>
            </Field>
            {editing.role === 'vendedor' && (
              <Field label="Tienda asignada">
                <select value={editing.location_id ?? ''} onChange={(e) => setEditing({ ...editing, location_id: e.target.value })}>
                  <option value="">Elige una tienda</option>
                  {stores.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </Field>
            )}
            {editing.id && (
              <CheckboxField label="Activo" checked={editing.is_active} onChange={(is_active) => setEditing({ ...editing, is_active })} />
            )}
          </div>
          <Alert onClose={() => setError('')}>{error}</Alert>
          <div className="adm-form-actions">
            <button type="button" className="adm-btn adm-btn-primary" onClick={submit}>Guardar</button>
            <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setEditing(null)}>Cancelar</button>
          </div>
        </div>
      )}

      <div className="adm-card adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Tienda</th>
              <th>Estado</th>
              <th aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.id} className={s.is_active ? '' : 'adm-row-inactive'}>
                <td><strong>{s.name}</strong></td>
                <td className="adm-muted">{s.email}</td>
                <td>{s.role === 'admin' ? <Pill tone="dark">Administrador</Pill> : <Pill>Vendedor</Pill>}</td>
                <td>{s.location_id ? locationMap[s.location_id]?.name : <span className="adm-muted">Todas</span>}</td>
                <td>{s.is_active ? 'Activo' : 'Inactivo'}</td>
                <td className="adm-table-actions">
                  <button type="button" className="adm-btn adm-btn-small" onClick={() => setEditing({ ...s })}>Editar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
