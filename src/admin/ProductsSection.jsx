import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import ProductEditor from './ProductEditor';
import { AVAILABILITY_OPTIONS, describeError, formatUsd, optionLabel } from './utils';
import { Alert, ColorDot } from './ui';

const LIST_SELECT = `
  id, title, slug, price_usd, availability, gender, is_active, is_featured, sort_order,
  categories ( name, brand_id, brands ( name ) ),
  product_variants ( id, sku, name, hex, sort_order, product_images ( url, is_primary, sort_order ) )
`;

function sortedVariants(product) {
  return [...product.product_variants].sort((a, b) => a.sort_order - b.sort_order);
}

function coverImage(product) {
  const first = sortedVariants(product)[0];
  if (!first) return null;
  const images = [...first.product_images].sort((a, b) => a.sort_order - b.sort_order);
  return (images.find((i) => i.is_primary) || images[0])?.url ?? null;
}

export default function ProductsSection() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [brandFilter, setBrandFilter] = useState('all');
  const [search, setSearch] = useState('');
  // undefined = editor cerrado, null = producto nuevo, string = id en edición
  const [editorId, setEditorId] = useState(undefined);
  const [editorNotice, setEditorNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const [productsRes, categoriesRes] = await Promise.all([
      supabase.from('products').select(LIST_SELECT).order('sort_order').order('title'),
      supabase.from('categories').select('id, name, brand_id, sort_order, brands ( name )').order('sort_order'),
    ]);
    const loadError = productsRes.error || categoriesRes.error;
    if (loadError) setError(describeError(loadError));
    else {
      setProducts(productsRes.data);
      setCategories(categoriesRes.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const brands = useMemo(() => {
    const map = new Map();
    for (const c of categories) map.set(c.brand_id, c.brands?.name);
    return [...map].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [categories]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((p) => {
      if (brandFilter !== 'all' && p.categories?.brand_id !== brandFilter) return false;
      if (!term) return true;
      return (
        p.title.toLowerCase().includes(term) ||
        p.product_variants.some((v) => v.sku.toLowerCase().includes(term))
      );
    });
  }, [products, brandFilter, search]);

  if (editorId !== undefined) {
    return (
      <ProductEditor
        key={editorId ?? 'new'}
        productId={editorId}
        categories={categories}
        initialNotice={editorNotice}
        onCreated={(id) => {
          setEditorNotice('Producto creado. Ahora sube las imágenes de cada variante.');
          setEditorId(id);
        }}
        onClose={() => {
          setEditorId(undefined);
          setEditorNotice('');
          load();
        }}
      />
    );
  }

  return (
    <section className="adm-section">
      <header className="adm-section-header">
        <div>
          <h1>Productos</h1>
          <p className="adm-intro">
            Cada producto tiene al menos una variante (color + SKU), y cada variante sus imágenes.
          </p>
        </div>
        <button
          type="button"
          className="adm-btn adm-btn-primary"
          onClick={() => setEditorId(null)}
          disabled={categories.length === 0}
        >
          Nuevo producto
        </button>
      </header>

      <Alert onClose={() => setError('')}>{error}</Alert>
      {!loading && categories.length === 0 && (
        <Alert kind="info">Para crear productos necesitas al menos una marca y una categoría.</Alert>
      )}

      <div className="adm-toolbar">
        <select value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)}>
          <option value="all">Todas las marcas</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <input
          type="search"
          placeholder="Buscar por título o SKU"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="adm-card adm-table-wrap">
        {loading ? (
          <p className="adm-muted">Cargando…</p>
        ) : visible.length === 0 ? (
          <p className="adm-muted">No hay productos.</p>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th aria-label="Imagen" />
                <th>Producto</th>
                <th>Marca · Categoría</th>
                <th>Precio</th>
                <th>Variantes</th>
                <th>Disponibilidad</th>
                <th>Estado</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => {
                const cover = coverImage(p);
                return (
                  <tr key={p.id} className={p.is_active ? '' : 'adm-row-inactive'}>
                    <td>
                      {cover ? <img src={cover} alt="" className="adm-thumb" /> : <span className="adm-thumb adm-thumb-empty" />}
                    </td>
                    <td>
                      <strong>{p.title}</strong>
                      <div className="adm-muted adm-small">{p.slug}</div>
                    </td>
                    <td>{p.categories?.brands?.name} · {p.categories?.name}</td>
                    <td>{formatUsd(p.price_usd)}</td>
                    <td>
                      <div className="adm-variant-chips">
                        {sortedVariants(p).map((v) => (
                          <span key={v.id} className="adm-chip" title={v.name || 'Sin color'}>
                            <ColorDot hex={v.hex} />
                            {v.sku}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>{optionLabel(AVAILABILITY_OPTIONS, p.availability)}</td>
                    <td>
                      {p.is_active ? 'Activo' : 'Inactivo'}
                      {p.is_featured && <span className="adm-badge">Destacado</span>}
                    </td>
                    <td className="adm-table-actions">
                      <button type="button" className="adm-btn adm-btn-small" onClick={() => setEditorId(p.id)}>
                        Editar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
