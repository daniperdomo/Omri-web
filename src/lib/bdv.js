// Utilidades y reglas de validación alineadas 1:1 con Omri-sistema (bdv-conciliar / API P2C BDV).

export const DOC_TYPES = ['V', 'E', 'J', 'G', 'P'];

export const PHONE_PREFIXES = ['0412', '0414', '0416', '0422', '0424', '0426'];

// Códigos SUDEBAN de bancos venezolanos (idénticos a Omri-sistema/src/admin/erp/bdvApi.js)
export const VE_BANKS = [
  { code: '0102', name: 'Banco de Venezuela' },
  { code: '0105', name: 'Banco Mercantil' },
  { code: '0134', name: 'Banesco' },
  { code: '0108', name: 'BBVA Provincial' },
  { code: '0191', name: 'Banco Nacional de Crédito (BNC)' },
  { code: '0172', name: 'Bancamiga' },
  { code: '0114', name: 'Bancaribe' },
  { code: '0115', name: 'Banco Exterior' },
  { code: '0151', name: 'BFC Banco Fondo Común' },
  { code: '0163', name: 'Banco del Tesoro' },
  { code: '0175', name: 'Banco Digital de los Trabajadores (Bicentenario)' },
  { code: '0177', name: 'BANFANB' },
  { code: '0138', name: 'Banco Plaza' },
  { code: '0156', name: '100% Banco' },
  { code: '0157', name: 'DelSur Banco Universal' },
  { code: '0168', name: 'Bancrecer' },
  { code: '0169', name: 'R4 / Mi Banco' },
  { code: '0171', name: 'Banco Activo' },
  { code: '0174', name: 'Banplus' },
  { code: '0128', name: 'Banco Caroní' },
  { code: '0137', name: 'Banco Sofitasa' },
  { code: '0104', name: 'Venezolano de Crédito' },
  { code: '0178', name: 'N58 Banco Digital' },
  { code: '0166', name: 'Banco Agrícola de Venezuela' },
  { code: '0173', name: 'Banco Internacional de Desarrollo' },
];

export const VE_BANK_MAP = Object.fromEntries(VE_BANKS.map((b) => [b.code, b.name]));

// Teléfono receptor BDV de Omri (erp_settings.bdv_destination_phone)
export const DEFAULT_BDV_DESTINATION_PHONE = '04129459730';
export const DEFAULT_BDV_BANK_LABEL = 'Banco de Venezuela (0102)';

export const BDV_PHONE_RE = /^04(12|14|16|22|24|26)\d{7}$/;
export const BDV_REF_RE = /^\d{4,8}$/;
export const BDV_CEDULA_RE = /^[VEJGP]\d{5,10}$/;
export const BDV_BANK_RE = /^\d{4}$/;

export function normalizeVePhone(raw) {
  let digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('58') && digits.length === 12) {
    digits = `0${digits.slice(2)}`;
  } else if (digits.length === 10 && digits.startsWith('4')) {
    digits = `0${digits}`;
  }
  return digits.slice(0, 11);
}

export function formatVePhoneDisplay(raw) {
  const digits = normalizeVePhone(raw);
  if (digits.length === 11) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  return String(raw || '');
}

export function normalizeVeCedula(raw) {
  const clean = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  if (/^\d{5,10}$/.test(clean)) return `V${clean}`;
  return clean;
}

export function extractBdvReference(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  return digits.length > 8 ? digits.slice(-8) : digits;
}

export function caracasDateString(date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Caracas',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(date)
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function shiftYmdDays(ymd, deltaDays) {
  const ts = Date.parse(`${ymd}T12:00:00Z`);
  if (!Number.isFinite(ts)) return ymd;
  const shifted = new Date(ts + deltaDays * 86_400_000);
  return shifted.toISOString().slice(0, 10);
}

export function diffCalendarDays(fromYmd, toYmd) {
  const a = Date.parse(`${fromYmd}T12:00:00Z`);
  const b = Date.parse(`${toYmd}T12:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export function buildBdvReconciliationPayload({
  bankCode,
  payerPhone,
  payerCedula,
  reference,
  paymentDate,
  amountVes,
  destinationPhone = DEFAULT_BDV_DESTINATION_PHONE,
}) {
  const cleanBank = String(bankCode || '').replace(/\D/g, '');
  const cleanPhone = normalizeVePhone(payerPhone);
  const cleanCedula = normalizeVeCedula(payerCedula);
  const cleanRef = extractBdvReference(reference);
  const cleanDest = normalizeVePhone(destinationPhone);
  const amountNum = Math.round((Number(amountVes) + Number.EPSILON) * 100) / 100;

  return {
    bancoOrigen: cleanBank,
    telefonoPagador: cleanPhone,
    telefonoDestino: cleanDest,
    cedulaPagador: cleanCedula,
    referencia: cleanRef,
    fechaPago: paymentDate,
    importe: Number.isFinite(amountNum) && amountNum > 0 ? amountNum.toFixed(2) : '0.00',
    reqCed: false,
  };
}
