import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import SimpleCrud from './SimpleCrud';
import { describeError, formatDateTime } from './utils';
import { Alert } from './ui';

const yesNo = (value) => (value ? 'Sí' : 'No');

// ---------------------------------------------------------------- Marcas
const BRAND_ORDER = [{ column: 'sort_order' }, { column: 'name' }];
const BRAND_COLUMNS = [
  {
    key: 'logo_url',
    label: '',
    render: (r) => (r.logo_url ? <img src={r.logo_url} alt="" className="adm-thumb adm-thumb-small" /> : null),
  },
  { key: 'name', label: 'Nombre' },
  { key: 'slug', label: 'Slug' },
  { key: 'sort_order', label: 'Orden' },
  { key: 'is_active', label: 'Activa', render: (r) => yesNo(r.is_active) },
];
const BRAND_FIELDS = [
  { name: 'name', label: 'Nombre', type: 'text', required: true },
  { name: 'slug', label: 'Slug', type: 'text', required: true, help: 'Identificador en la URL: minúsculas, sin espacios (ej. casio).' },
  { name: 'logo_url', label: 'Logo', type: 'image', folder: 'marcas' },
  { name: 'tagline', label: 'Frase corta', type: 'text' },
  { name: 'sort_order', label: 'Orden', type: 'number' },
  { name: 'description', label: 'Descripción (cabecera del catálogo)', type: 'textarea' },
  { name: 'is_active', label: 'Activa (visible en la web)', type: 'checkbox' },
];
const emptyBrand = () => ({ name: '', slug: '', sort_order: 0, is_active: true });

export function BrandsSection() {
  return (
    <SimpleCrud
      table="brands"
      title="Marcas"
      intro="Solo se puede eliminar una marca sin productos. Para ocultarla de la web, desmarca «Activa»."
      orderBy={BRAND_ORDER}
      columns={BRAND_COLUMNS}
      fields={BRAND_FIELDS}
      emptyRecord={emptyBrand}
      slugSource="name"
      createLabel="Nueva marca"
    />
  );
}

// ---------------------------------------------------------------- Categorías
const CATEGORY_SELECT = '*, brands(name)';
const CATEGORY_ORDER = [{ column: 'sort_order' }, { column: 'name' }];
const sortByBrand = (a, b) => (a.brands?.name || '').localeCompare(b.brands?.name || '');
const CATEGORY_COLUMNS = [
  { key: 'brand', label: 'Marca', render: (r) => r.brands?.name },
  { key: 'name', label: 'Nombre' },
  { key: 'slug', label: 'Slug' },
  { key: 'sort_order', label: 'Orden' },
  { key: 'is_active', label: 'Activa', render: (r) => yesNo(r.is_active) },
];
const emptyCategory = () => ({ brand_id: '', name: '', slug: '', sort_order: 0, is_active: true });

export function CategoriesSection() {
  const [brands, setBrands] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase
      .from('brands')
      .select('id, name')
      .order('sort_order')
      .then(({ data, error: loadError }) => {
        if (loadError) setError(describeError(loadError));
        setBrands(data || []);
      });
  }, []);

  const fields = useMemo(
    () => [
      {
        name: 'brand_id',
        label: 'Marca',
        type: 'select',
        required: true,
        options: [{ value: '', label: 'Elige una marca' }, ...(brands || []).map((b) => ({ value: b.id, label: b.name }))],
      },
      { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'ej. G-SHOCK' },
      { name: 'slug', label: 'Slug', type: 'text', required: true, help: 'Único dentro de la marca.' },
      { name: 'sort_order', label: 'Orden en el menú', type: 'number' },
      { name: 'is_active', label: 'Activa (visible en la web)', type: 'checkbox' },
    ],
    [brands],
  );

  if (error) return <Alert>{error}</Alert>;
  if (!brands) return <p className="adm-muted">Cargando…</p>;
  if (brands.length === 0) return <Alert kind="info">Crea primero una marca.</Alert>;

  return (
    <SimpleCrud
      table="categories"
      title="Categorías"
      intro="Líneas de producto de cada marca (G-SHOCK, Edifice, Vintage…). Solo se puede eliminar una categoría sin productos."
      select={CATEGORY_SELECT}
      orderBy={CATEGORY_ORDER}
      sortRows={sortByBrand}
      columns={CATEGORY_COLUMNS}
      fields={fields}
      emptyRecord={emptyCategory}
      slugSource="name"
      createLabel="Nueva categoría"
    />
  );
}

// ---------------------------------------------------------------- Tasa de cambio
const RATE_ORDER = [{ column: 'effective_at', ascending: false }];
const RATE_COLUMNS = [
  {
    key: 'rate_ves',
    label: 'Bs. por 1 USD',
    render: (r) => Number(r.rate_ves).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 4 }),
  },
  { key: 'source', label: 'Origen', render: (r) => (r.source === 'bcv' ? 'BCV' : 'Manual') },
  { key: 'effective_at', label: 'Vigente desde', render: (r) => formatDateTime(r.effective_at) },
];
const RATE_FIELDS = [
  { name: 'rate_ves', label: 'Bs. por 1 USD', type: 'number', step: '0.0001', required: true },
  {
    name: 'source',
    label: 'Origen',
    type: 'select',
    options: [
      { value: 'manual', label: 'Manual' },
      { value: 'bcv', label: 'BCV' },
    ],
  },
  { name: 'effective_at', label: 'Vigente desde', type: 'datetime', required: true },
];
const emptyRate = () => ({ rate_ves: '', source: 'manual', effective_at: new Date().toISOString() });

export function RatesSection() {
  return (
    <SimpleCrud
      table="exchange_rates"
      title="Tasa de cambio"
      intro="La web usa la tasa más reciente. Para cambiarla, registra una nueva en lugar de editar la anterior: así se conserva el historial."
      orderBy={RATE_ORDER}
      columns={RATE_COLUMNS}
      fields={RATE_FIELDS}
      emptyRecord={emptyRate}
      createLabel="Registrar tasa"
    />
  );
}

// ---------------------------------------------------------------- Ajustes del sitio
const SETTING_ORDER = [{ column: 'key' }];
const SETTING_COLUMNS = [
  { key: 'key', label: 'Clave' },
  { key: 'value', label: 'Valor' },
];
const SETTING_FIELDS = [
  { name: 'key', label: 'Clave', type: 'text', required: true, readOnlyOnEdit: true, placeholder: 'ej. whatsapp_number' },
  { name: 'value', label: 'Valor', type: 'textarea', required: true },
];
const emptySetting = () => ({ key: '', value: '' });

export function SettingsSection() {
  return (
    <SimpleCrud
      table="site_settings"
      title="Ajustes del sitio"
      intro="Todo lo que guardes aquí es público (WhatsApp, redes sociales…). No guardes contraseñas ni datos privados."
      primaryKey="key"
      orderBy={SETTING_ORDER}
      columns={SETTING_COLUMNS}
      fields={SETTING_FIELDS}
      emptyRecord={emptySetting}
      createLabel="Nuevo ajuste"
    />
  );
}
