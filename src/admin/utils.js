import { supabase } from '../lib/supabase';

export const BUCKET = 'catalogo';

export const GENDER_OPTIONS = [
  { value: 'hombre', label: 'Hombre' },
  { value: 'mujer', label: 'Mujer' },
  { value: 'unisex', label: 'Unisex' },
];

// La disponibilidad no coincide con el stock: se puso a mano antes de existir el inventario.
export function isOutOfSync(availability, stock) {
  if (stock == null) return false;
  return (availability === 'disponible') !== (stock > 0);
}

export const BADGE_TYPE_OPTIONS = [
  { value: '', label: 'Sin tipo' },
  { value: 'popular', label: 'Popular' },
  { value: 'feature', label: 'Característica' },
  { value: 'tech', label: 'Tecnología' },
  { value: 'material', label: 'Material' },
  { value: 'new', label: 'Nuevo' },
];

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

const isSpecHeading = (spec) => spec.value == null || spec.value === '';

export function specsToText(specs) {
  return (specs || [])
    .map((spec) => (isSpecHeading(spec) ? spec.label : `${spec.label} | ${spec.value}`))
    .join('\n');
}

// Una línea sin "|" es el título de un grupo. Las líneas "Etiqueta | Valor"
// que van debajo son los campos de ese grupo.
export function textToSpecs(text) {
  return (text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf('|');
      if (idx === -1) return { label: line, value: null };
      const label = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      if (!label) throw new Error(`La especificación "${line}" no tiene etiqueta antes de "|".`);
      return { label, value };
    });
}

// Mismos límites que el bucket (database/seguridad.sql).
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
const IMAGE_MAX_MB = 5;

export async function uploadImage(file, folder) {
  if (!IMAGE_TYPES.includes(file.type)) {
    throw new Error(`«${file.name}» no es una imagen válida. Usa JPG, PNG, WebP, AVIF o GIF.`);
  }
  if (file.size > IMAGE_MAX_MB * 1024 * 1024) {
    throw new Error(`«${file.name}» pesa más de ${IMAGE_MAX_MB} MB.`);
  }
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
