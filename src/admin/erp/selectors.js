// Utilidades derivadas del estado del ERP
export function stockAt(stock, variantId, scope) {
  const row = stock[variantId] ?? {};
  if (!scope || scope === 'all') return Object.values(row).reduce((a, b) => a + b, 0);
  return row[scope] ?? 0;
}

export function saleCost(sale) {
  return sale.items.reduce((sum, i) => sum + i.unit_cost_usd * i.quantity, 0);
}

export function variantLabel(v) {
  return v.color ? `${v.product} · ${v.color}` : v.product;
}
