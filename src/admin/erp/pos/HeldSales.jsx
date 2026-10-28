import { Play, Trash2 } from 'lucide-react';
import { time } from '../format';
import { Modal } from './Modal';

// Ventas en espera: se pausa una venta para atender a otro cliente y se retoma después.
export default function HeldSales({ held, fmt, alt, hasCurrent, onResume, onDiscard, onClose }) {
  return (
    <Modal onClose={onClose} labelledBy="pos-held-title">
      <h2 id="pos-held-title">Ventas en espera</h2>
      <p className="adm-muted">
        {hasCurrent ? 'Al retomar una, la venta actual queda en espera en su lugar.' : 'Elige la venta que quieres retomar.'}
      </p>
      {held.length === 0 ? (
        <p className="pos-customer-empty">No hay ventas en espera.</p>
      ) : (
        <ul className="pos-held-list">
          {held.map((h) => (
            <li key={h.id}>
              <span className="pos-held-info">
                <strong>{h.customer?.name ?? 'Sin cliente'}</strong>
                <small>
                  {time(h.createdAt)} · {h.units} {h.units === 1 ? 'artículo' : 'artículos'}
                </small>
              </span>
              <span className="pos-held-total">
                <strong>{fmt(h.totalUsd)}</strong>
                <small>{alt(h.totalUsd)}</small>
              </span>
              <button type="button" className="pos-btn pos-btn-sm pos-btn-dark" onClick={() => onResume(h)}>
                <Play size={14} /> Retomar
              </button>
              <button
                type="button"
                className="pos-icon-btn"
                onClick={() => window.confirm('¿Descartar esta venta en espera?') && onDiscard(h.id)}
                aria-label="Descartar venta en espera"
                title="Descartar"
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="pos-modal-actions">
        <button type="button" className="pos-btn" onClick={onClose}>
          Cerrar
        </button>
      </div>
    </Modal>
  );
}

