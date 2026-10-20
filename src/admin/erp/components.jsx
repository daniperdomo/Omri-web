import { channelLabel } from './format';

export function PageHeader({ title, intro, children }) {
  return (
    <header className="adm-section-header">
      <div>
        <h1>{title}</h1>
        {intro && <p className="adm-intro">{intro}</p>}
      </div>
      {children && <div className="erp-header-actions">{children}</div>}
    </header>
  );
}

export function Kpi({ label, value, detail, tone }) {
  return (
    <div className="adm-card erp-kpi">
      <span className="erp-kpi-label">{label}</span>
      <strong className={`erp-kpi-value ${tone ? `is-${tone}` : ''}`}>{value}</strong>
      {detail && <span className="erp-kpi-detail">{detail}</span>}
    </div>
  );
}

export function ChannelTag({ channel }) {
  return <span className={`erp-tag erp-tag-${channel}`}>{channelLabel(channel)}</span>;
}

export function Pill({ tone = 'neutral', children }) {
  return <span className={`erp-pill erp-pill-${tone}`}>{children}</span>;
}

export function LocationSelect({ locations, value, onChange, includeAll = false, allLabel = 'Todas las ubicaciones', placeholder, id }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {includeAll && <option value="all">{allLabel}</option>}
      {placeholder && <option value="">{placeholder}</option>}
      {locations
        .filter((l) => l.is_active)
        .map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
    </select>
  );
}

export function DemoNotice() {
  return (
    <div className="erp-demo-notice">
      <strong>Ventas de prueba.</strong> El inventario es real, pero las ventas y los usuarios todavía son una
      demostración: no descuentan stock y se borran al recargar la página.
    </div>
  );
}

export function NoLocationsNotice({ locations }) {
  if (locations.some((l) => l.is_active)) return null;
  return (
    <div className="erp-demo-notice">
      <strong>Todavía no hay ubicaciones.</strong> Crea tus tiendas y almacenes en{' '}
      <a href="#ubicaciones">Configuración › Ubicaciones</a> para empezar a cargar inventario.
    </div>
  );
}
