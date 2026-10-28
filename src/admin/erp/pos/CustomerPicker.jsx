import { useEffect, useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { Modal } from './Modal';
import CustomerForm from '../CustomerForm';
import { searchCustomers } from '../salesApi';
import { describeError } from '../../utils';
import { formatDoc } from '../format';

// "V-20555777", "j123456789", "20555777" → { doc_type, doc_number } para precargar el alta.
function docFromTerm(term) {
  const match = term.trim().match(/^([VEJGCP])[-\s]?([0-9A-Za-z.-]+)$/i);
  if (match) return { doc_type: match[1].toUpperCase(), doc_number: match[2].replace(/[.-]/g, '') };
  const digits = term.replace(/\D/g, '');
  return digits.length >= 5 && digits.length === term.replace(/[\s.-]/g, '').length ? { doc_type: 'V', doc_number: digits } : null;
}

// Buscar o crear el cliente de la venta. Enter elige el primer resultado; si
// no hay y se escribió un documento, abre el alta con ese número.
export default function CustomerPicker({ current, onPick, onClose }) {
  const [step, setStep] = useState('search');
  const [term, setTerm] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const id = setTimeout(async () => {
      setLoading(true);
      try {
        const rows = await searchCustomers(term);
        if (!cancelled) {
          setResults(rows);
          setError('');
        }
      } catch (err) {
        if (!cancelled) setError(describeError(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [term]);

  const doc = docFromTerm(term);

  const onKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (results[0] && term.trim()) onPick(results[0]);
    else if (doc) setStep('new');
  };

  return (
    <Modal onClose={onClose} labelledBy="pos-customer-title">
      {step === 'search' ? (
        <>
          <div>
            <h2 id="pos-customer-title">Cliente de la venta</h2>
            <p className="adm-muted">Busca por cédula, RIF, nombre o teléfono.</p>
          </div>
          <div className="pos-customer-search">
            <Search size={17} />
            <input type="search" autoFocus value={term} onChange={(e) => setTerm(e.target.value)} onKeyDown={onKeyDown} placeholder="V-20555777 o Luis Rojas" />
          </div>
          {error && <p className="pos-error-line">{error}</p>}
          <ul className="pos-customer-results">
            {results.map((c) => (
              <li key={c.id}>
                <button type="button" className={current?.id === c.id ? 'is-active' : ''} onClick={() => onPick(c)}>
                  <strong>{c.name}</strong>
                  <span>
                    {formatDoc(c)}
                    {c.phone ? ` · ${c.phone}` : ''}
                  </span>
                </button>
              </li>
            ))}
            {!loading && results.length === 0 && (
              <li className="pos-customer-empty">
                {term.trim() ? `Ningún cliente coincide con «${term.trim()}».` : 'Todavía no hay clientes.'}
                {doc && (
                  <button type="button" className="pos-btn pos-btn-sm" onClick={() => setStep('new')}>
                    <UserPlus size={15} /> Crear cliente {doc.doc_type}-{doc.doc_number}
                  </button>
                )}
              </li>
            )}
          </ul>
          <div className="pos-modal-actions is-split">
            <button type="button" className="pos-btn" onClick={() => onPick(null)}>
              Consumidor final
            </button>
            <button type="button" className="pos-btn pos-btn-primary" onClick={() => setStep('new')}>
              <UserPlus size={16} /> Nuevo cliente
            </button>
          </div>
        </>
      ) : (
        <>
          <div>
            <h2 id="pos-customer-title">Nuevo cliente</h2>
            <p className="adm-muted">Se guarda para las próximas ventas.</p>
          </div>
          <CustomerForm
            initial={doc ?? (term.trim() && !/\d/.test(term) ? { name: term.trim() } : undefined)}
            onSaved={onPick}
            onCancel={() => setStep('search')}
            submitLabel="Guardar y asignar"
            cancelLabel="← Volver"
          />
        </>
      )}
    </Modal>
  );
}
