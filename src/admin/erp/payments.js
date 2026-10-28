// Misma regla que sales_register (database/pagos_caja.sql): los montos en Bs se
// convierten con la tasa de la venta; lo cobrado − el vuelto = total (± 1 centavo).

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const toNumber = (text) => Number(String(text ?? '').replace(',', '.'));

const TOLERANCE = 0.01;

// Nota de crédito para usar en la próxima venta (la deja la ventana de devolución).
export const PENDING_CREDIT_KEY = 'omri-pos-credit';

export const toUsd = (amount, currency, rate) => (currency === 'ves' ? (rate > 0 ? round2(amount) / rate : 0) : round2(amount));
export const fromUsd = (usd, currency, rate) => round2(currency === 'ves' ? usd * rate : usd);

// lines: [{ key, methodId, amount (texto), reference, auto }]
// La línea `auto` (la última agregada sin editar) siempre cubre lo que falta.
export function computePayment(total, rate, lines, methodMap) {
  const fixedUsd = lines.reduce((s, l) => {
    const m = methodMap[l.methodId];
    return l.auto || !m ? s : s + toUsd(toNumber(l.amount) || 0, m.currency, rate);
  }, 0);

  const resolved = lines.map((l) => {
    const m = methodMap[l.methodId];
    const amount = l.auto ? Math.max(0, fromUsd(total - fixedUsd, m.currency, rate)) : toNumber(l.amount) || 0;
    return { ...l, method: m, value: amount, usd: toUsd(amount, m.currency, rate) };
  });

  const receivedUsd = resolved.reduce((s, l) => s + l.usd, 0);
  const missingUsd = round2(Math.max(0, total - receivedUsd));
  const overUsd = receivedUsd - total > TOLERANCE ? round2(receivedUsd - total) : 0;

  let error = null;
  for (const l of resolved) {
    if (!(l.value > 0)) error ??= `Indica el monto de «${l.method.name}».`;
    else if (l.method.requires_reference && !l.reference?.trim()) error ??= `Indica la referencia de «${l.method.name}».`;
  }
  if (total - receivedUsd > TOLERANCE) error ??= 'Falta cobrar.';

  return { lines: resolved, receivedUsd, missingUsd, overUsd, error };
}

// Por defecto el vuelto se da en efectivo de la moneda del último pago en efectivo.
export function defaultChangeMethod(lines, methods) {
  const cash = methods.filter((m) => m.is_active && m.is_cash);
  const lastCash = [...lines].reverse().find((l) => l.method?.is_cash);
  return (lastCash && cash.find((m) => m.currency === lastCash.method.currency)) ?? cash.find((m) => m.currency === 'usd') ?? cash[0] ?? null;
}
