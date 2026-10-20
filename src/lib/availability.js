const STATUS = {
  disponible: { key: 'disponible', label: 'Disponible', detail: 'Disponible', tone: 'in' },
  agotado: { key: 'agotado', label: 'Agotado', detail: 'Agotado por ahora', tone: 'out' },
  proximamente: { key: 'proximamente', label: 'Próximamente', detail: 'Próximamente', tone: 'soon' },
};

// Con variante: su propio stock (inStock true/false). Si la variante aún no
// tiene inventario (null), manda la disponibilidad del producto.
// Los datos estáticos de respaldo solo traen product.inStock.
export function availabilityOf(product, variant = null) {
  const productKey = product.availability ?? (product.inStock ? 'disponible' : 'agotado');
  if (variant?.inStock != null) {
    if (variant.inStock) return STATUS.disponible;
    return productKey === 'proximamente' ? STATUS.proximamente : STATUS.agotado;
  }
  return STATUS[productKey] ?? STATUS.agotado;
}

// La variante que representa una tarjeta o ficha cuando no hay color elegido.
export const defaultVariant = (product) => (product.variants?.length === 1 ? product.variants[0] : null);
