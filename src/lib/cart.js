import { useSyncExternalStore } from 'react';
import { defaultVariant } from './availability';
import { formatCardPresentation } from './productMeta';

const STORAGE_KEY = 'omri_cart_v1';
export const FREE_SHIPPING_USD = 100;

function loadPersisted() {
  if (typeof window === 'undefined') return { items: [], note: '' };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { items: [], note: '' };
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed?.items)
      ? parsed.items.filter(
          (item) =>
            item &&
            typeof item.key === 'string' &&
            typeof item.slug === 'string' &&
            Number.isFinite(Number(item.priceUsd)) &&
            Number(item.quantity) >= 1,
        )
      : [];
    const note = typeof parsed?.note === 'string' ? parsed.note : '';
    return { items, note };
  } catch {
    return { items: [], note: '' };
  }
}

const initial = loadPersisted();

let state = {
  items: initial.items,
  note: initial.note,
  isOpen: false,
};

const listeners = new Set();

function persist() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ items: state.items, note: state.note }),
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function setState(next, shouldPersist = true) {
  state = { ...state, ...next };
  if (shouldPersist) persist();
  for (const listener of listeners) listener();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getSnapshot = () => state;
const SERVER_SNAPSHOT = { items: [], note: '', isOpen: false };
const getServerSnapshot = () => SERVER_SNAPSHOT;

// Sync across tabs if user has multiple tabs open
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      const synced = loadPersisted();
      setState({ items: synced.items, note: synced.note }, false);
    }
  });
}

export function useCart() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function openCart() {
  setState({ isOpen: true }, false);
}

export function closeCart() {
  setState({ isOpen: false }, false);
}

export function setCartNote(note) {
  setState({ note: String(note || '').slice(0, 300) });
}

export function addToCart(product, chosenColor = null, quantity = 1, { openDrawer = true } = {}) {
  if (!product) return;
  const qty = Math.max(1, Math.floor(Number(quantity) || 1));
  const variant = chosenColor || defaultVariant(product) || product.variants?.[0] || null;
  const colorObj = chosenColor?.name ? chosenColor : null;
  const variantKey = variant?.id || 'default';
  const key = `${product.id}:${variantKey}`;

  const { eyebrow, displayTitle } = formatCardPresentation(product, null);

  const existingIdx = state.items.findIndex((item) => item.key === key);
  let nextItems;

  if (existingIdx >= 0) {
    nextItems = state.items.map((item, idx) =>
      idx === existingIdx ? { ...item, quantity: item.quantity + qty } : item,
    );
  } else {
    const newItem = {
      key,
      productId: product.id,
      variantId: variant?.id || null,
      slug: product.slug,
      brand: product.brand,
      brandName: product.brandName,
      eyebrow,
      displayTitle,
      fullTitle: product.title,
      sku: variant?.sku || null,
      colorId: colorObj?.id || null,
      colorName: colorObj?.name || null,
      colorHex: colorObj?.hex || null,
      image: colorObj?.image || variant?.image || product.image || null,
      priceUsd: Number(product.price) || 0,
      quantity: qty,
    };
    nextItems = [newItem, ...state.items];
  }

  setState({
    items: nextItems,
    isOpen: openDrawer ? true : state.isOpen,
  });
}

export function updateCartQuantity(key, nextQuantity) {
  const qty = Math.floor(Number(nextQuantity) || 0);
  if (qty <= 0) {
    removeFromCart(key);
    return;
  }
  setState({
    items: state.items.map((item) => (item.key === key ? { ...item, quantity: qty } : item)),
  });
}

export function removeFromCart(key) {
  setState({
    items: state.items.filter((item) => item.key !== key),
  });
}

export function clearCart() {
  setState({ items: [], note: '' });
}
