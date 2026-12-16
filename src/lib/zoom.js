// Cliente para la API pública de Grupo ZOOM Venezuela vía proxy /api/zoom/* en Cloudflare Worker.

// Fallback states matching ZOOM codestado IDs in case upstream is unreachable
export const FALLBACK_ZOOM_STATES = [
  { id: 17, name: 'AMAZONAS' },
  { id: 18, name: 'ANZOATEGUI' },
  { id: 19, name: 'APURE' },
  { id: 20, name: 'ARAGUA' },
  { id: 21, name: 'BARINAS' },
  { id: 22, name: 'BOLIVAR' },
  { id: 23, name: 'CARABOBO' },
  { id: 24, name: 'COJEDES' },
  { id: 26, name: 'DELTA AMACURO' },
  { id: 2, name: 'DISTRITO CAPITAL' },
  { id: 3, name: 'FALCON' },
  { id: 4, name: 'GUARICO' },
  { id: 25, name: 'LA GUAIRA' },
  { id: 6, name: 'LARA' },
  { id: 7, name: 'MERIDA' },
  { id: 8, name: 'MIRANDA' },
  { id: 9, name: 'MONAGAS' },
  { id: 10, name: 'NUEVA ESPARTA' },
  { id: 11, name: 'PORTUGUESA' },
  { id: 12, name: 'SUCRE' },
  { id: 13, name: 'TACHIRA' },
  { id: 14, name: 'TRUJILLO' },
  { id: 15, name: 'YARACUY' },
  { id: 16, name: 'ZULIA' },
];

const memoryCache = new Map();

export function toTitleCaseEs(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/(^|\s|[-.(/])([a-záéíóúñ])/g, (_, sep, ch) => `${sep}${ch.toUpperCase()}`);
}

async function cachedGet(url) {
  if (memoryCache.has(url)) return memoryCache.get(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const payload = await res.json();
  const items = Array.isArray(payload?.items) ? payload.items : [];
  memoryCache.set(url, items);
  return items;
}

export async function fetchZoomEstados() {
  try {
    const items = await cachedGet('/api/zoom/estados');
    return items.length > 0 ? items : FALLBACK_ZOOM_STATES;
  } catch {
    return FALLBACK_ZOOM_STATES;
  }
}

export async function fetchZoomCiudades(codestado) {
  if (!codestado) return [];
  try {
    return await cachedGet(`/api/zoom/ciudades?codestado=${encodeURIComponent(codestado)}`);
  } catch {
    return [];
  }
}

export async function fetchZoomOficinas(codciudad) {
  if (!codciudad) return [];
  try {
    return await cachedGet(`/api/zoom/oficinas?codciudad=${encodeURIComponent(codciudad)}`);
  } catch {
    return [];
  }
}
