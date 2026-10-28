import { useState } from 'react';
import { Alert } from '../ui';
import { saveCustomerRpc } from './salesApi';
import { DOC_TYPES } from './format';

const EMPTY = { doc_type: 'V', doc_number: '', name: '', phone: '', email: '' };

// Alta o edición de un cliente. Las reglas (formato del documento, duplicados)
// las valida la base: database/clientes.sql.
export default function CustomerForm({ initial, onSaved, onCancel, submitLabel = 'Guardar', cancelLabel = 'Cancelar' }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const result = await saveCustomerRpc(form);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    onSaved(result.customer);
  };

  return (
    <form className="erp-customer-form" onSubmit={submit}>
      <label className="erp-customer-field">
        <span>Documento</span>
        <span className="erp-doc-input">
          <select value={form.doc_type} onChange={(e) => set({ doc_type: e.target.value })} aria-label="Tipo de documento">
            {DOC_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.value}</option>
            ))}
          </select>
          <input
            type="text"
            inputMode={form.doc_type === 'P' ? 'text' : 'numeric'}
            value={form.doc_number}
            onChange={(e) => set({ doc_number: e.target.value })}
            placeholder={['J', 'G', 'C'].includes(form.doc_type) ? '12345678-9' : '20555777'}
            autoFocus={!form.doc_number}
            required
          />
        </span>
      </label>
      <label className="erp-customer-field">
        <span>Nombre completo o razón social</span>
        <input type="text" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nombre Apellido" autoFocus={Boolean(form.doc_number)} required />
      </label>
      <div className="erp-customer-row">
        <label className="erp-customer-field">
          <span>Teléfono (opcional)</span>
          <input type="tel" value={form.phone ?? ''} onChange={(e) => set({ phone: e.target.value })} placeholder="0414 123 4567" />
        </label>
        <label className="erp-customer-field">
          <span>Correo (opcional)</span>
          <input type="email" value={form.email ?? ''} onChange={(e) => set({ email: e.target.value })} placeholder="correo@ejemplo.com" />
        </label>
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <div className="erp-customer-actions">
        <button type="button" className="adm-btn adm-btn-secondary" onClick={onCancel}>{cancelLabel}</button>
        <button type="submit" className="adm-btn adm-btn-primary" disabled={busy}>{busy ? 'Guardando…' : submitLabel}</button>
      </div>
    </form>
  );
}
