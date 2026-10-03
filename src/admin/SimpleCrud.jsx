import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { describeError, fromLocalInput, slugify, toLocalInput } from './utils';
import { Alert, CheckboxField, Field, ImageInput } from './ui';

// `orderBy` y `fields` deben ser estables (constantes de módulo o useMemo):
// `orderBy` forma parte de la carga y un array nuevo en cada render la repetiría.
export default function SimpleCrud({
  table,
  title,
  intro,
  primaryKey = 'id',
  select = '*',
  orderBy,
  sortRows,
  columns,
  fields,
  emptyRecord,
  slugSource,
  createLabel = 'Nuevo',
}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase.from(table).select(select);
    for (const o of orderBy || []) query = query.order(o.column, { ascending: o.ascending ?? true });
    const { data, error: loadError } = await query;
    if (loadError) setError(describeError(loadError));
    else setRows(sortRows ? [...data].sort(sortRows) : data);
    setLoading(false);
  }, [table, select, orderBy, sortRows]);

  useEffect(() => {
    load();
  }, [load]);

  const toForm = (record) =>
    Object.fromEntries(
      fields.map((f) => {
        const v = record[f.name];
        if (f.type === 'datetime') return [f.name, toLocalInput(v)];
        if (f.type === 'checkbox') return [f.name, Boolean(v)];
        return [f.name, v ?? ''];
      }),
    );

  const toPayload = (form, mode) =>
    Object.fromEntries(
      fields
        .filter((f) => !(mode === 'edit' && f.readOnlyOnEdit))
        .map((f) => {
          const v = form[f.name];
          if (f.type === 'number') return [f.name, v === '' ? null : Number(v)];
          if (f.type === 'datetime') return [f.name, fromLocalInput(v)];
          if (f.type === 'checkbox') return [f.name, Boolean(v)];
          const text = typeof v === 'string' ? v.trim() : v;
          return [f.name, text === '' ? null : text];
        }),
    );

  const startCreate = () => {
    setNotice('');
    setError('');
    setEditing({ mode: 'create', original: null, form: toForm(emptyRecord()), slugTouched: false });
  };

  const startEdit = (row) => {
    setNotice('');
    setError('');
    setEditing({ mode: 'edit', original: row, form: toForm(row), slugTouched: true });
  };

  const setField = (name, value) => {
    setEditing((prev) => {
      const form = { ...prev.form, [name]: value };
      let slugTouched = prev.slugTouched;
      if (name === 'slug') slugTouched = true;
      if (slugSource && name === slugSource && !slugTouched) form.slug = slugify(value);
      return { ...prev, form, slugTouched };
    });
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const payload = toPayload(editing.form, editing.mode);
    const { error: saveError } =
      editing.mode === 'create'
        ? await supabase.from(table).insert(payload)
        : await supabase.from(table).update(payload).eq(primaryKey, editing.original[primaryKey]);
    setSaving(false);
    if (saveError) {
      setError(describeError(saveError));
      return;
    }
    setNotice(editing.mode === 'create' ? 'Creado correctamente.' : 'Cambios guardados.');
    setEditing(null);
    load();
  };

  const remove = async () => {
    if (!window.confirm('¿Eliminar este registro? Esta acción no se puede deshacer.')) return;
    const { error: deleteError } = await supabase
      .from(table)
      .delete()
      .eq(primaryKey, editing.original[primaryKey]);
    if (deleteError) {
      setError(describeError(deleteError));
      return;
    }
    setNotice('Eliminado.');
    setEditing(null);
    load();
  };

  const renderInput = (f) => {
    const value = editing.form[f.name];
    const disabled = editing.mode === 'edit' && f.readOnlyOnEdit;
    const onChange = (e) => setField(f.name, e.target.value);
    switch (f.type) {
      case 'textarea':
        return <textarea rows={f.rows || 3} value={value} onChange={onChange} required={f.required} />;
      case 'number':
        return <input type="number" step={f.step || '1'} value={value} onChange={onChange} required={f.required} />;
      case 'datetime':
        return <input type="datetime-local" value={value} onChange={onChange} required={f.required} />;
      case 'select':
        return (
          <select value={value} onChange={onChange} required={f.required} disabled={disabled}>
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        );
      case 'image':
        return <ImageInput value={value} onChange={(v) => setField(f.name, v)} folder={f.folder} />;
      default:
        return (
          <input
            type="text"
            value={value}
            onChange={onChange}
            required={f.required}
            disabled={disabled}
            placeholder={f.placeholder}
          />
        );
    }
  };

  return (
    <section className="adm-section">
      <header className="adm-section-header">
        <div>
          <h1>{title}</h1>
          {intro && <p className="adm-intro">{intro}</p>}
        </div>
        {!editing && (
          <button type="button" className="adm-btn adm-btn-primary" onClick={startCreate}>
            {createLabel}
          </button>
        )}
      </header>

      <Alert onClose={() => setError('')}>{error}</Alert>
      <Alert kind="success" onClose={() => setNotice('')}>{notice}</Alert>

      {editing && (
        <form className="adm-card adm-form" onSubmit={save}>
          <h2>{editing.mode === 'create' ? createLabel : 'Editar'}</h2>
          <div className="adm-form-grid">
            {fields.map((f) =>
              f.type === 'checkbox' ? (
                <CheckboxField
                  key={f.name}
                  label={f.label}
                  checked={editing.form[f.name]}
                  onChange={(v) => setField(f.name, v)}
                />
              ) : (
                <Field key={f.name} label={f.label} help={f.help} wide={f.type === 'textarea' || f.type === 'image'}>
                  {renderInput(f)}
                </Field>
              ),
            )}
          </div>
          <div className="adm-form-actions">
            {editing.mode === 'edit' && (
              <button type="button" className="adm-btn adm-btn-danger" onClick={remove}>
                Eliminar
              </button>
            )}
            <span className="adm-spacer" />
            <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </form>
      )}

      <div className="adm-card adm-table-wrap">
        {loading ? (
          <p className="adm-muted">Cargando…</p>
        ) : rows.length === 0 ? (
          <p className="adm-muted">Todavía no hay registros.</p>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                {columns.map((c) => <th key={c.key}>{c.label}</th>)}
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row[primaryKey]}>
                  {columns.map((c) => (
                    <td key={c.key}>{c.render ? c.render(row) : (row[c.key] ?? '—')}</td>
                  ))}
                  <td className="adm-table-actions">
                    <button type="button" className="adm-btn adm-btn-small" onClick={() => startEdit(row)}>
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
