import { supabase } from '../lib/supabase';

export const BUCKET = 'catalogo';

export const GENDER_OPTIONS = [
  { value: 'hombre', label: 'Hombre' },
  { value: 'mujer', label: 'Mujer' },
  { value: 'unisex', label: 'Unisex' },
];

export const AVAILABILITY_OPTIONS = [
  { value: 'disponible', label: 'Disponible' },
  { value: 'agotado', label: 'Agotado' },
  { value: 'proximamente', label: 'Próximamente' },
];

export const BADGE_TYPE_OPTIONS = [
  { value: '', label: 'Sin tipo' },
  { value: 'popular', label: 'Popular' },
  { value: 'feature', label: 'Característica' },
  { value: 'tech', label: 'Tecnología' },
  { value: 'material', label: 'Material' },
  { value: 'new', label: 'Nuevo' },
];

export function optionLabel(options, value) {
  return options.find((o) => o.value === value)?.label ?? value ?? '—';
}

export function slugify(text) {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function describeError(error) {
  if (!error) return '';
  const message = error.message || String(error);
  switch (error.code) {
    case '23505':
      return 'Ya existe un registro con ese valor (por ejemplo, el mismo slug, SKU o color).';
    case '23503':
      return 'No se puede borrar porque tiene elementos asociados. Desactívalo en su lugar.';
    case '23502':
      return 'Falta un campo obligatorio.';
    case '42501':
      return 'No tienes permisos para esta acción.';
    case '22P02':
      return 'Hay un valor con formato inválido.';
    case '23514':
      return message.includes('violates check constraint')
        ? 'Algún valor no cumple las reglas (precio negativo, color hex inválido…).'
        : message;
    default:
      return message;
  }
}

// <input type="datetime-local"> trabaja en hora local sin zona; la base guarda ISO.
export function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(value) {
  return value ? new Date(value).toISOString() : null;
}

export function formatDateTime(iso) {
  return iso
    ? new Date(iso).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short' })
    : '—';
}

export function formatUsd(value) {
  return `$${Number(value).toFixed(2)}`;
}

export function linesToList(text) {
  return (text || '').split('\n').map((l) => l.trim()).filter(Boolean);
}

export function specsToText(specs) {
  return (specs || []).map((s) => `${s.label} | ${s.value}`).join('\n');
}

export function textToSpecs(text) {
  return linesToList(text).map((line) => {
    const idx = line.indexOf('|');
    if (idx === -1) {
      throw new Error(`La especificación "${line}" no tiene el separador "|" (Etiqueta | Valor).`);
    }
    return { label: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
  });
}

export async function uploadImage(file, folder) {
  const ext = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : 'jpg';
  const base = slugify(file.name.replace(/\.[^.]+$/, '')) || 'imagen';
  const path = `${folder}/${Date.now()}-${base}.${ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { cacheControl: '3600', upsert: false });
  if (error) throw error;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// Solo borra archivos de nuestro bucket; ignora rutas de /public u otras URLs.
export async function removeStoredImages(urls) {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const paths = urls
    .filter((u) => u && u.includes(marker))
    .map((u) => decodeURIComponent(u.split(marker)[1]));
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
}
