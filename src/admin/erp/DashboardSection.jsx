import { Store } from 'lucide-react';
import { useErp } from './context';
import { saleCost, stockAt } from './selectors';
import { DemoNotice, Kpi, PageHeader } from './components';
import { int, isToday, money, pct, withinDays } from './format';

export default function DashboardSection() {
  const { sales, stock, variants, scope, setScope, locations, isAdmin, user, locationMap } = useErp();

  const confirmed = sales.filter((s) => s.status === 'confirmada' && (scope === 'all' || s.location_id === scope));

  const today = confirmed.filter((s) => isToday(s.placed_at));
  const todayTotal = today.reduce((sum, s) => sum + s.total_usd, 0);
  const todayCost = today.reduce((sum, s) => sum + saleCost(s), 0);
  const todayUnits = today.reduce((sum, s) => sum + s.items.reduce((a, i) => a + i.quantity, 0), 0);
  const profit = todayTotal - todayCost;

  const units = variants.reduce((sum, v) => sum + stockAt(stock, v.id, scope), 0);
  const value = variants.reduce((sum, v) => sum + stockAt(stock, v.id, scope) * v.avg_cost_usd, 0);

  const week = confirmed.filter((s) => withinDays(s.placed_at, 7));
  const weekTotal = week.reduce((sum, s) => sum + s.total_usd, 0);
  const scopeName = scope === 'all' ? 'todas las ubicaciones' : locationMap[scope]?.name;

  return (
    <section className="adm-section">
      <PageHeader
        title="Dashboard"
        intro={isAdmin ? `Operación de hoy en ${scopeName}.` : `Hola, ${user.name.split(' ')[0]}. Así va ${scopeName} hoy.`}
      >
        {isAdmin ? (
          <label className="erp-chip erp-chip-select">
            <Store size={14} />
            <select id="scope-select" value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Ubicación">
              <option value="all">Todas las ubicaciones</option>
              {locations
                .filter((l) => l.is_active)
                .map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
            </select>
          </label>
        ) : (
          <span className="erp-chip">
            <Store size={14} /> {locationMap[scope]?.name}
          </span>
        )}
      </PageHeader>
      <DemoNotice />

      <div className="erp-kpis">
        <Kpi label="Ventas hoy" value={money(todayTotal)} detail={`${today.length} ventas`} />
        {isAdmin ? (
          <Kpi
            label="Utilidad hoy"
            value={money(profit)}
            detail={todayTotal ? `${pct(profit / todayTotal)} de margen` : 'Sin ventas'}
            tone={profit < 0 ? 'danger' : undefined}
          />
        ) : (
          <Kpi label="Unidades vendidas hoy" value={int(todayUnits)} />
        )}
        <Kpi label="Unidades en stock" value={int(units)} detail={`${variants.length} SKU`} />
        {isAdmin ? (
          <Kpi label="Valor del inventario (costo)" value={money(value)} />
        ) : (
          <Kpi label="Ventas últimos 7 días" value={money(weekTotal)} detail={`${week.length} ventas`} />
        )}
      </div>
    </section>
  );
}
