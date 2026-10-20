import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import VariantsEditor from './VariantsEditor';
import AvailabilityStatus from './AvailabilityStatus';
import { loadProductStock } from './erp/inventoryApi';
import {
  BADGE_TYPE_OPTIONS,
  GENDER_OPTIONS,
  describeError,
  fromLocalInput,
  isOutOfSync,
  linesToList,
  removeStoredImages,
  slugify,
  specsToText,
  textToSpecs,
  toLocalInput,
} from './utils';
import { Alert, CheckboxField, Field, HexInput } from './ui';

const DETAIL_SELECT = '*, product_variants ( *, product_images ( * ) )';

const emptyForm = () => ({
  category_id: '',
  title: '',
  slug: '',
  subtitle: '',
  description: '',
  price_usd: '',
  gender: 'unisex',
  availability: 'agotado',
  badge_label: '',
  badge_type: '',
  features: '',
  specifications: '',
  is_featured: false,
  sort_order: 0,
  published_at: toLocalInput(new Date().toISOString()),
  is_active: true,
});

function productToForm(p) {
  return {
    category_id: p.category_id,
    title: p.title,
    slug: p.slug,
    subtitle: p.subtitle || '',
    description: p.description || '',
    price_usd: p.price_usd,
    gender: p.gender,
    availability: p.availability,
    badge_label: p.badge_label || '',
    badge_type: p.badge_type || '',
    features: (p.features || []).join('\n'),
    specifications: specsToText(p.specifications),
    is_featured: p.is_featured,
    sort_order: p.sort_order,
    published_at: toLocalInput(p.published_at),
    is_active: p.is_active,
  };
}

function formToPayload(form) {
  const price = Number(form.price_usd);
  if (form.price_usd === '' || Number.isNaN(price)) throw new Error('Indica un precio válido en USD.');
  if (!form.category_id) throw new Error('Elige una categoría.');
  return {
    category_id: form.category_id,
    title: form.title.trim(),
    slug: form.slug.trim(),
    subtitle: form.subtitle.trim() || null,
    description: form.description.trim() || null,
    price_usd: price,
    gender: form.gender,
    availability: form.availability,
    badge_label: form.badge_label.trim() || null,
    badge_type: form.badge_type || null,
    features: linesToList(form.features),
    specifications: textToSpecs(form.specifications),
    is_featured: form.is_featured,
    sort_order: Number(form.sort_order) || 0,
    published_at: fromLocalInput(form.published_at),
    is_active: form.is_active,
  };
}

function sortVariants(variants) {
  return [...variants]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((v) => ({ ...v, product_images: [...v.product_images].sort((a, b) => a.sort_order - b.sort_order) }));
}

export default function ProductEditor({ productId, categories, initialNotice = '', onCreated, onClose }) {
  const isNew = productId === null;
  const [form, setForm] = useState(isNew ? emptyForm() : null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [newVariants, setNewVariants] = useState([{ sku: '', name: '', hex: '' }]);
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(initialNotice);
  const [savedAvailability, setSavedAvailability] = useState(null);
  // null = sin inventario instalado (o producto nuevo)
  const [stock, setStock] = useState(null);

  const categoryOptions = useMemo(
    () =>
      [...categories]
        .sort((a, b) => (a.brands?.name || '').localeCompare(b.brands?.name || '') || a.sort_order - b.sort_order)
        .map((c) => ({ value: c.id, label: `${c.brands?.name} · ${c.name}` })),
    [categories],
  );

  const loadProduct = useCallback(async () => {
    const [{ data, error: loadError }, totals] = await Promise.all([
      supabase.from('products').select(DETAIL_SELECT).eq('id', productId).single(),
      loadProductStock(productId).catch(() => null),
    ]);
    if (loadError) {
      setError(describeError(loadError));
    } else {
      setForm(productToForm(data));
      setSavedAvailability(data.availability);
      setStock(totals ? totals[productId] ?? 0 : null);
      setVariants(sortVariants(data.product_variants));
    }
    setLoading(false);
  }, [productId]);

  const refreshAvailability = useCallback(async () => {
    const { data } = await supabase.from('products').select('availability').eq('id', productId).single();
    if (data) {
      setSavedAvailability(data.availability);
      setForm((prev) => ({ ...prev, availability: data.availability }));
    }
  }, [productId]);

  const reloadVariants = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('product_variants')
      .select('*, product_images ( * )')
      .eq('product_id', productId);
    if (loadError) setError(describeError(loadError));
    else setVariants(sortVariants(data));
  }, [productId]);

  useEffect(() => {
    if (!isNew) loadProduct();
  }, [isNew, loadProduct]);

  const setField = (name, value) => {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'title' && !slugTouched) next.slug = slugify(value);
      return next;
    });
    if (name === 'slug') setSlugTouched(true);
  };

  const setNewVariant = (index, name, value) => {
    setNewVariants((prev) => prev.map((v, i) => (i === index ? { ...v, [name]: value } : v)));
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    let payload;
    try {
      payload = formToPayload(form);
    } catch (err) {
      setError(err.message);
      return;
    }

    if (isNew) {
      const variantsPayload = newVariants.map((v, i) => ({
        sku: v.sku.trim(),
        name: v.name.trim() || null,
        hex: v.hex || null,
        sort_order: i,
      }));
      if (variantsPayload.some((v) => !v.sku)) {
        setError('Cada variante necesita un SKU.');
        return;
      }
      setSaving(true);
      const { data: newId, error: createError } = await supabase.rpc('admin_create_product', {
        product: payload,
        variants: variantsPayload,
      });
      setSaving(false);
      if (createError) setError(describeError(createError));
      else onCreated(newId);
      return;
    }

    setSaving(true);
    const { error: updateError } = await supabase.from('products').update(payload).eq('id', productId);
    setSaving(false);
    if (updateError) setError(describeError(updateError));
    else {
      setNotice('Producto guardado.');
      await refreshAvailability();
    }
  };

  const deleteProduct = async () => {
    const ok = window.confirm(
      '¿Eliminar el producto con todas sus variantes e imágenes?\n\nSi solo quieres ocultarlo de la web, desmarca «Activo».',
    );
    if (!ok) return;
    const urls = variants.flatMap((v) => v.product_images.map((i) => i.url));
    const { error: deleteError } = await supabase.from('products').delete().eq('id', productId);
    if (deleteError) {
      setError(describeError(deleteError));
      return;
    }
    await removeStoredImages(urls);
    onClose();
  };

  if (loading) return <p className="adm-muted">Cargando producto…</p>;
  if (!form) {
    return (
      <section className="adm-section">
        <Alert>{error || 'No se encontró el producto.'}</Alert>
        <button type="button" className="adm-btn adm-btn-secondary" onClick={onClose}>Volver</button>
      </section>
    );
  }

  return (
    <section className="adm-section">
      <header className="adm-section-header">
        <div>
          <button type="button" className="adm-link" onClick={onClose}>← Volver a productos</button>
          <h1>{isNew ? 'Nuevo producto' : form.title || 'Producto'}</h1>
        </div>
      </header>

      <Alert onClose={() => setError('')}>{error}</Alert>
      <Alert kind="success" onClose={() => setNotice('')}>{notice}</Alert>

      <form className="adm-card adm-form" onSubmit={save}>
        <h2>Ficha del producto</h2>
        <div className="adm-form-grid">
          <Field label="Categoría (define la marca)">
            <select value={form.category_id} onChange={(e) => setField('category_id', e.target.value)} required>
              <option value="">Elige una categoría</option>
              {categoryOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Título">
            <input type="text" value={form.title} onChange={(e) => setField('title', e.target.value)} required />
          </Field>
          <Field label="Slug" help="Identificador en la URL. Se genera desde el título.">
            <input type="text" value={form.slug} onChange={(e) => setField('slug', e.target.value)} required />
          </Field>
          <Field label="Subtítulo">
            <input type="text" value={form.subtitle} onChange={(e) => setField('subtitle', e.target.value)} />
          </Field>
          <Field label="Precio (USD)">
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.price_usd}
              onChange={(e) => setField('price_usd', e.target.value)}
              required
            />
          </Field>
          <Field label="Género">
            <select value={form.gender} onChange={(e) => setField('gender', e.target.value)}>
              {GENDER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
          {!isNew && (
            <>
              <Field
                label="Disponibilidad en la web"
                help={
                  isOutOfSync(savedAvailability, stock)
                    ? 'Se puso a mano antes del inventario. Se corrige al sincronizar desde Existencias o al mover stock.'
                    : 'La controla el inventario: Disponible con stock, Agotado en 0.'
                }
              >
                <div className="erp-static-field">
                  <AvailabilityStatus availability={savedAvailability} stock={stock} />
                </div>
              </Field>
              <div className="adm-field">
                <CheckboxField
                  label="Próximamente (viene en camino)"
                  checked={form.availability === 'proximamente'}
                  onChange={(v) => setField('availability', v ? 'proximamente' : stock > 0 ? 'disponible' : 'agotado')}
                />
                <span className="adm-field-help">
                  {stock > 0 ? 'Solo se puede marcar cuando no hay stock.' : 'Se quita solo cuando entra stock.'}
                </span>
              </div>
            </>
          )}
          <Field label="Insignia (texto)" help="ej. Lo más vendido, GPS, Nuevo">
            <input type="text" value={form.badge_label} onChange={(e) => setField('badge_label', e.target.value)} />
          </Field>
          <Field label="Insignia (tipo)">
            <select value={form.badge_type} onChange={(e) => setField('badge_type', e.target.value)}>
              {BADGE_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
          <Field label="Fecha de publicación" help="Los más recientes aparecen en «Latest Drops».">
            <input
              type="datetime-local"
              value={form.published_at}
              onChange={(e) => setField('published_at', e.target.value)}
            />
          </Field>
          <Field label="Orden">
            <input type="number" value={form.sort_order} onChange={(e) => setField('sort_order', e.target.value)} />
          </Field>
          <Field label="Descripción" help="Separa los párrafos con una línea en blanco." wide>
            <textarea rows={4} value={form.description} onChange={(e) => setField('description', e.target.value)} />
          </Field>
          <Field label="Características" help="Una por línea." wide>
            <textarea rows={5} value={form.features} onChange={(e) => setField('features', e.target.value)} />
          </Field>
          <Field
            label="Especificaciones"
            help="Una línea sin | es un título (Conectividad, Audio…). Debajo, cada campo: Etiqueta | Valor. Varios campos seguidos quedan en el mismo grupo."
            wide
          >
            <textarea
              rows={8}
              value={form.specifications}
              onChange={(e) => setField('specifications', e.target.value)}
              placeholder={'Conectividad\nVersión Bluetooth | 6.0\nChip | BT8932E\n\nAudio\nTamaño del driver | Ø10mm\nCódecs de audio | AAC / SBC'}
            />
          </Field>
          <CheckboxField label="Destacado en la home" checked={form.is_featured} onChange={(v) => setField('is_featured', v)} />
          <CheckboxField label="Activo (visible en la web)" checked={form.is_active} onChange={(v) => setField('is_active', v)} />
        </div>

        {isNew && (
          <div className="adm-subsection">
            <h3>Variantes</h3>
            <p className="adm-muted adm-small">
              Una por color. Si el producto no tiene colores, deja una sola variante con el SKU y sin nombre ni color.
              Las imágenes se suben después de crear el producto.
            </p>
            {newVariants.map((v, i) => (
              <div key={i} className="adm-variant-row">
                <Field label="SKU">
                  <input type="text" value={v.sku} onChange={(e) => setNewVariant(i, 'sku', e.target.value)} required />
                </Field>
                <Field label="Nombre del color">
                  <input type="text" value={v.name} onChange={(e) => setNewVariant(i, 'name', e.target.value)} />
                </Field>
                <Field label="Color">
                  <HexInput value={v.hex} onChange={(hex) => setNewVariant(i, 'hex', hex)} />
                </Field>
                {newVariants.length > 1 && (
                  <button
                    type="button"
                    className="adm-btn adm-btn-small adm-btn-danger"
                    onClick={() => setNewVariants((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    Quitar
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="adm-btn adm-btn-secondary"
              onClick={() => setNewVariants((prev) => [...prev, { sku: '', name: '', hex: '' }])}
            >
              + Agregar variante
            </button>
          </div>
        )}

        <div className="adm-form-actions">
          {!isNew && (
            <button type="button" className="adm-btn adm-btn-danger" onClick={deleteProduct}>
              Eliminar producto
            </button>
          )}
          <span className="adm-spacer" />
          <button type="button" className="adm-btn adm-btn-secondary" onClick={onClose}>
            {isNew ? 'Cancelar' : 'Cerrar'}
          </button>
          <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
            {saving ? 'Guardando…' : isNew ? 'Crear producto' : 'Guardar ficha'}
          </button>
        </div>
      </form>

      {!isNew && (
        <VariantsEditor
          productId={productId}
          productTitle={form.title}
          variants={variants}
          onReload={reloadVariants}
          onError={setError}
          onNotice={setNotice}
        />
      )}
    </section>
  );
}
