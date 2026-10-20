import { Pill } from './erp/components';
import { int } from './erp/format';
import { isOutOfSync } from './utils';

const STATUS = {
  disponible: { tone: 'success', label: 'Disponible' },
  agotado: { tone: 'danger', label: 'Agotado' },
  proximamente: { tone: 'warning', label: 'Próximamente' },
};

// Lo que ve la web y, si se conoce, el stock que lo respalda.
export default function AvailabilityStatus({ availability, stock }) {
  const status = STATUS[availability] ?? STATUS.agotado;
  return (
    <span className="adm-availability">
      <Pill tone={status.tone}>{status.label}</Pill>
      {stock != null && <span className="adm-muted adm-small">{int(stock)} u.</span>}
      {isOutOfSync(availability, stock) && <span className="adm-small erp-text-warning">Sin sincronizar</span>}
    </span>
  );
}
