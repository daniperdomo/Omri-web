import { useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { describeError, removeStoredImages, uploadImage } from './utils';
import { ColorDot, Field, HexInput } from './ui';

const emptyDraft = { sku: '', name: '', hex: '' };

export default function VariantsEditor({ productId, productTitle, variants, onReload, onError, onNotice }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);

  const addVariant = async (e) => {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase.from('product_variants').insert({
      product_id: productId,
      sku: draft.sku.trim(),
      name: draft.name.trim() || null,
      hex: draft.hex || null,
      sort_order: variants.length,
    });
    setSaving(false);
    if (error) {
      onError(describeError(error));
      return;
    }
    setDraft(emptyDraft);
    setAdding(false);
    onNotice('Variante agregada.');
    onReload();
  };

  return (
    <div className="adm-card">
      <div className="adm-card-header">
        <h2>Variantes e imágenes</h2>
        {!adding && (
          <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setAdding(true)}>
            + Agregar variante
          </button>
        )}
      </div>

      {adding && (
        <form className="adm-variant-row adm-variant-new" onSubmit={addVariant}>
          <Field label="SKU">
            <input
              type="text"
              value={draft.sku}
              onChange={(e) => setDraft({ ...draft, sku: e.target.value })}
              required
              autoFocus
            />
          </Field>
          <Field label="Nombre del color">
            <input type="text" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          <Field label="Color">
            <HexInput value={draft.hex} onChange={(hex) => setDraft({ ...draft, hex })} />
          </Field>
          <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>Agregar</button>
          <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setAdding(false)}>Cancelar</button>
        </form>
      )}

      {variants.map((v) => (
        <VariantCard
          key={v.id}
          variant={v}
          productId={productId}
          productTitle={productTitle}
          onReload={onReload}
          onError={onError}
          onNotice={onNotice}
        />
      ))}
    </div>
  );
}

function VariantCard({ variant, productId, productTitle, onReload, onError, onNotice }) {
  const fileRef = useRef(null);
  const [form, setForm] = useState({
    sku: variant.sku,
    name: variant.name || '',
    hex: variant.hex || '',
    sort_order: variant.sort_order,
  });
  const [busy, setBusy] = useState(false);
  const images = variant.product_images;

  const dirty =
    form.sku !== variant.sku ||
    form.name !== (variant.name || '') ||
    form.hex !== (variant.hex || '') ||
    Number(form.sort_order) !== variant.sort_order;

  const run = async (action, successMessage) => {
    setBusy(true);
    try {
      await action();
      if (successMessage) onNotice(successMessage);
    } catch (err) {
      onError(describeError(err));
    } finally {
      setBusy(false);
      onReload();
    }
  };

  const check = ({ error }) => {
    if (error) throw error;
  };

  const saveVariant = () =>
    run(async () => {
      check(
        await supabase
          .from('product_variants')
          .update({
            sku: form.sku.trim(),
            name: form.name.trim() || null,
            hex: form.hex || null,
            sort_order: Number(form.sort_order) || 0,
          })
          .eq('id', variant.id),
      );
    }, 'Variante guardada.');

  const deleteVariant = () => {
    if (!window.confirm(`¿Eliminar la variante ${variant.sku} y sus imágenes?`)) return;
    run(async () => {
      check(await supabase.from('product_variants').delete().eq('id', variant.id));
      await removeStoredImages(images.map((i) => i.url));
    }, 'Variante eliminada.');
  };

  const uploadFiles = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    const alt = variant.name ? `${productTitle} - ${variant.name}` : productTitle;
    const hasPrimary = images.some((i) => i.is_primary);
    run(async () => {
      for (const [i, file] of files.entries()) {
        const url = await uploadImage(file, `productos/${productId}/${variant.id}`);
        check(
          await supabase.from('product_images').insert({
            variant_id: variant.id,
            url,
            alt,
            sort_order: images.length + i,
            is_primary: !hasPrimary && i === 0,
          }),
        );
      }
    }, files.length === 1 ? 'Imagen subida.' : `${files.length} imágenes subidas.`);
  };

  // El índice único solo permite una principal: primero se quita la actual.
  const setPrimary = (image) =>
    run(async () => {
      check(
        await supabase
          .from('product_images')
          .update({ is_primary: false })
          .eq('variant_id', variant.id)
          .eq('is_primary', true),
      );
      check(await supabase.from('product_images').update({ is_primary: true }).eq('id', image.id));
    });

  const moveImage = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const reordered = [...images];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    run(async () => {
      for (const [i, img] of reordered.entries()) {
        if (img.sort_order !== i) {
          check(await supabase.from('product_images').update({ sort_order: i }).eq('id', img.id));
        }
      }
    });
  };

  const saveLabel = (image, label) => {
    if ((image.label || '') === label) return;
    run(async () => {
      check(await supabase.from('product_images').update({ label: label || null }).eq('id', image.id));
    });
  };

  const deleteImage = (image) => {
    if (!window.confirm('¿Eliminar esta imagen?')) return;
    run(async () => {
      check(await supabase.from('product_images').delete().eq('id', image.id));
      await removeStoredImages([image.url]);
    }, 'Imagen eliminada.');
  };

  return (
    <div className="adm-variant-card">
      <div className="adm-variant-row">
        <span className="adm-variant-swatch">
          <ColorDot hex={form.hex} />
        </span>
        <Field label="SKU">
          <input type="text" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
        </Field>
        <Field label="Nombre del color">
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Sin color"
          />
        </Field>
        <Field label="Color">
          <HexInput value={form.hex} onChange={(hex) => setForm({ ...form, hex })} />
        </Field>
        <Field label="Orden">
          <input
            type="number"
            className="adm-input-narrow"
            value={form.sort_order}
            onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
          />
        </Field>
        <button type="button" className="adm-btn adm-btn-primary" onClick={saveVariant} disabled={!dirty || busy}>
          Guardar
        </button>
        <button type="button" className="adm-btn adm-btn-danger" onClick={deleteVariant} disabled={busy}>
          Eliminar
        </button>
      </div>

      <div className="adm-gallery">
        {images.map((img, index) => (
          <figure key={img.id} className={`adm-gallery-item ${img.is_primary ? 'is-primary' : ''}`}>
            <img src={img.url} alt={img.alt || ''} />
            <input
              type="text"
              defaultValue={img.label || ''}
              placeholder="Etiqueta (ej. Vista frontal)"
              onBlur={(e) => saveLabel(img, e.target.value.trim())}
            />
            <div className="adm-gallery-actions">
              <button type="button" onClick={() => moveImage(index, -1)} disabled={busy || index === 0} aria-label="Mover a la izquierda">←</button>
              <button type="button" onClick={() => moveImage(index, 1)} disabled={busy || index === images.length - 1} aria-label="Mover a la derecha">→</button>
              {img.is_primary ? (
                <span className="adm-badge">Principal</span>
              ) : (
                <button type="button" onClick={() => setPrimary(img)} disabled={busy}>Hacer principal</button>
              )}
              <button type="button" className="adm-danger-text" onClick={() => deleteImage(img)} disabled={busy}>
                Borrar
              </button>
            </div>
          </figure>
        ))}

        <button
          type="button"
          className="adm-gallery-upload"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
        >
          {busy ? 'Procesando…' : '+ Subir imágenes'}
        </button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" multiple hidden onChange={uploadFiles} />
      </div>
    </div>
  );
}
