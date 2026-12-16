import { createElement, useEffect, useState } from 'react';

const NAVIGATE_EVENT = 'omri:navigate';

export function navigate(to, { replace = false } = {}) {
  const current = window.location.pathname + window.location.search;
  if (to === current) return;
  const state = { internal: true };
  if (replace) window.history.replaceState(state, '', to);
  else window.history.pushState(state, '', to);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
  if (!replace) window.scrollTo({ top: 0, behavior: 'instant' });
}

// Volver dentro de la web si se llegó navegando; si la página se abrió desde un
// enlace compartido no hay historial propio y se va a `fallback`.
export function goBack(fallback) {
  if (window.history.state?.internal) window.history.back();
  else navigate(fallback);
}

export function usePathname() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const sync = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', sync);
    window.addEventListener(NAVIGATE_EVENT, sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener(NAVIGATE_EVENT, sync);
    };
  }, []);

  return pathname;
}

export function parseRoute(pathname) {
  const parts = pathname
    .split('/')
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });

  if (parts.length === 0) return { name: 'home' };
  if (parts.length === 1 && parts[0].toLowerCase() === 'mapa-del-sitio') return { name: 'sitemap' };
  if (parts.length === 1 && ['pagar', 'checkout'].includes(parts[0].toLowerCase())) return { name: 'checkout' };
  if (parts[0] === 'producto' && parts.length === 2) return { name: 'product', slug: parts[1] };
  if (parts.length === 1) return { name: 'catalog', brand: parts[0].toLowerCase(), category: null };
  if (parts.length === 2) return { name: 'catalog', brand: parts[0].toLowerCase(), category: parts[1].toLowerCase() };
  return { name: 'not-found' };
}

export const productPath = (product, color) => {
  const path = `/producto/${encodeURIComponent(product.slug)}`;
  return color ? `${path}?color=${encodeURIComponent(color.id)}` : path;
};

export const catalogPath = (brandSlug, categorySlug) =>
  categorySlug ? `/${brandSlug}/${encodeURIComponent(categorySlug)}` : `/${brandSlug}`;

const isPlainLeftClick = (event) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

export function Link({ to, replace = false, onClick, target, ...rest }) {
  return createElement('a', {
    href: to,
    target,
    onClick: (event) => {
      onClick?.(event);
      if (event.defaultPrevented || target || !isPlainLeftClick(event)) return;
      event.preventDefault();
      navigate(to, { replace });
    },
    ...rest,
  });
}
