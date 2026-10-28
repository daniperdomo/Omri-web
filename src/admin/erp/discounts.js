// Misma regla que database/descuentos.sql. La base es la que decide; esto solo
// muestra los totales y los errores antes de enviar la venta.

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const toNumber = (text) => Number(String(text ?? '').replace(',', '.'));

// discount: { type: 'pct' | 'usd', value: texto del input }
function amountOf(base, discount) {
  const value = toNumber(discount?.value);
  if (!discount?.value || value === 0) return { amount: 0 };
  if (!Number.isFinite(value) || value < 0) return { amount: 0, error: 'Los descuentos no pueden ser negativos.' };
  if (discount.type === 'pct') {
    if (value > 100) return { amount: 0, error: 'Un descuento no puede superar el 100 %.' };
    return { amount: round2((base * value) / 100) };
  }
  if (round2(value) > base) return { amount: 0, error: `El descuento de $${round2(value)} supera el importe de $${base}.` };
  return { amount: round2(value) };
}

export const toPayload = (discount) =>
  discount?.value ? { type: discount.type, value: toNumber(discount.value) } : null;

// rows: [{ sku, gross, discount }]. cap: % máximo del vendedor, o null (admin, sin límite).
export function computeSale(rows, globalDiscount, cap) {
  let error = null;
  const lines = rows.map((r) => {
    const { amount, error: lineError } = amountOf(r.gross, r.discount);
    if (lineError) error ??= `${r.sku}: ${lineError}`;
    else if (cap != null && amount > round2((r.gross * cap) / 100)) error ??= `El descuento de ${r.sku} supera tu máximo del ${cap} %.`;
    return { ...r, discountUsd: amount, net: round2(r.gross - amount) };
  });

  const gross = round2(lines.reduce((s, l) => s + l.gross, 0));
  const lineDiscounts = round2(lines.reduce((s, l) => s + l.discountUsd, 0));
  const subtotal = round2(gross - lineDiscounts);
  const global = amountOf(subtotal, globalDiscount);
  if (global.error) error ??= `Descuento general: ${global.error}`;
  const totalDiscount = round2(lineDiscounts + global.amount);
  if (cap != null && totalDiscount > (gross * cap) / 100 + 0.005 * (lines.length + 1)) {
    error ??= `El descuento total de la venta supera tu máximo del ${cap} %.`;
  }

  return { lines, gross, subtotal, globalDiscount: global.amount, totalDiscount, total: round2(subtotal - global.amount), error };
}
