import { useRef, useState } from 'react';
import { describeError, uploadImage } from './utils';

export function Field({ label, help, children, wide = false }) {
  return (
    <label className={`adm-field ${wide ? 'adm-field-wide' : ''}`}>
      <span className="adm-field-label">{label}</span>
      {children}
      {help && <span className="adm-field-help">{help}</span>}
    </label>
  );
}

export function CheckboxField({ label, checked, onChange }) {
  return (
    <label className="adm-checkbox">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

export function Alert({ kind = 'error', children, onClose }) {
  if (!children) return null;
  return (
    <div className={`adm-alert adm-alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <span>{children}</span>
      {onClose && (
        <button type="button" className="adm-alert-close" onClick={onClose} aria-label="Cerrar">×</button>
      )}
    </div>
  );
}

export function ImageInput({ value, onChange, folder }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      onChange(await uploadImage(file, folder));
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-image-input">
      {value && <img src={value} alt="" className="adm-thumb" />}
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder="URL o ruta (ej. /logo-casio.jpg)"
      />
      <button
        type="button"
        className="adm-btn adm-btn-secondary"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
      >
        {busy ? 'Subiendo…' : 'Subir'}
      </button>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" hidden onChange={handleFile} />
      {error && <span className="adm-field-error">{error}</span>}
    </div>
  );
}

export function HexInput({ value, onChange }) {
  return (
    <div className="adm-hex-input">
      <input
        type="color"
        value={value || '#000000'}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        aria-label="Elegir color"
      />
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value.trim())}
        placeholder="#1D1D1F (vacío = sin color)"
        maxLength={7}
      />
    </div>
  );
}

export function ColorDot({ hex }) {
  if (!hex) return null;
  return <span className="adm-color-dot" style={{ backgroundColor: hex }} />;
}
