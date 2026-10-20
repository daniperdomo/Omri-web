const usdFmt = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const intFmt = new Intl.NumberFormat('es-VE');

export const money = (value) => `$${usdFmt.format(Number(value) || 0)}`;
export const bs = (value) => `Bs. ${usdFmt.format(Number(value) || 0)}`;
export const int = (value) => intFmt.format(Number(value) || 0);
export const pct = (value) => `${Math.round((Number(value) || 0) * 100)}%`;

export function dateTime(iso) {
  return new Date(iso).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short' });
}

export const who = (email) => (email ? email.split('@')[0] : '—');

export function time(iso) {
  return new Date(iso).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });
}

export function isToday(iso) {
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

export function withinDays(iso, days) {
  return Date.now() - new Date(iso).getTime() <= days * 24 * 3600 * 1000;
}

export const CHANNELS = [
  { value: 'tienda', label: 'Tienda' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'instagram', label: 'Instagram' },
];

export const channelLabel = (value) => CHANNELS.find((c) => c.value === value)?.label ?? value;

export const MOVEMENT_REASONS = {
  venta: 'Venta',
  anulacion: 'Anulación',
  entrada: 'Entrada',
  transferencia: 'Transferencia',
  ajuste: 'Ajuste',
};

export const ADJUSTMENT_REASONS = [
  { value: 'conteo', label: 'Conteo físico' },
  { value: 'merma', label: 'Daño / merma' },
  { value: 'perdida', label: 'Pérdida / robo' },
  { value: 'otro', label: 'Otro' },
];

export const LOW_STOCK = 3; // total igual o menor = stock bajo
