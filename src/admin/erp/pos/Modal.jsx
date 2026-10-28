import { useEffect } from 'react';

// Ventana sobre la caja. Escape o clic fuera la cierran.
export function Modal({ onClose, labelledBy, children }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="pos-overlay is-fixed" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pos-modal" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        {children}
      </div>
    </div>
  );
}
