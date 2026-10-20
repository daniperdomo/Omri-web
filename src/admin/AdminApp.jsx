import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  Boxes,
  ExternalLink,
  FolderTree,
  Globe,
  History,
  LayoutDashboard,
  MapPin,
  Package,
  PackagePlus,
  Receipt,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Tag,
  Users,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import Login from './Login';
import ProductsSection from './ProductsSection';
import { BrandsSection, CategoriesSection, RatesSection, SettingsSection } from './catalogSections';
import { ErpProvider } from './erp/ErpContext';
import { useErp } from './erp/context';
import DashboardSection from './erp/DashboardSection';
import NewSaleSection from './erp/NewSaleSection';
import SalesHistorySection from './erp/SalesHistorySection';
import { MovementsSection, StockSection } from './erp/StockSections';
import { AdjustmentsSection, EntriesSection, TransfersSection } from './erp/InventoryDocs';
import { LocationsSection, UsersSection } from './erp/ConfigSections';

const GROUPS = [
  { id: 'ventas', label: 'Ventas', Icon: ShoppingCart, intro: 'Registra ventas y consulta el historial.' },
  { id: 'inventario', label: 'Inventario', Icon: Boxes, intro: 'Stock de las tiendas y el almacén.' },
  { id: 'web', label: 'Web', Icon: Globe, intro: 'Lo que se publica en la tienda.' },
  { id: 'config', label: 'Configuración', Icon: Settings, intro: 'Tasa de cambio, ubicaciones y usuarios.' },
];

// seller: true = también lo ve el vendedor. inventory: true = necesita el módulo de inventario cargado.
// Los ids se conservan para no romper enlaces (#ventas sigue siendo el historial).
const SECTIONS = [
  { id: 'resumen', group: 'inicio', label: 'Dashboard', Icon: LayoutDashboard, Component: DashboardSection, seller: true, inventory: true },
  { id: 'nueva-venta', group: 'ventas', label: 'Nueva venta', hint: 'Cobra y descuenta el stock de la tienda.', Icon: ShoppingCart, Component: NewSaleSection, seller: true, inventory: true },
  { id: 'ventas', group: 'ventas', label: 'Historial', hint: 'Consulta las ventas y anula si hubo un error.', Icon: Receipt, Component: SalesHistorySection, seller: true },
  { id: 'existencias', group: 'inventario', label: 'Existencias', hint: 'Stock por producto y ubicación.', Icon: Boxes, Component: StockSection, seller: true, inventory: true },
  { id: 'entradas', group: 'inventario', label: 'Entradas', hint: 'Recibe mercancía y actualiza el costo.', Icon: PackagePlus, Component: EntriesSection, inventory: true },
  { id: 'transferencias', group: 'inventario', label: 'Transferencias', hint: 'Mueve mercancía entre tiendas y almacén.', Icon: ArrowLeftRight, Component: TransfersSection, inventory: true },
  { id: 'ajustes-inventario', group: 'inventario', label: 'Ajustes', hint: 'Corrige conteos, mermas y pérdidas.', Icon: SlidersHorizontal, Component: AdjustmentsSection, inventory: true },
  { id: 'movimientos', group: 'inventario', label: 'Movimientos', hint: 'Cada unidad que entra o sale.', Icon: History, Component: MovementsSection, inventory: true },
  { id: 'productos', group: 'web', label: 'Productos', hint: 'Catálogo que se publica en la web.', Icon: Package, Component: ProductsSection },
  { id: 'marcas', group: 'web', label: 'Marcas', hint: 'Casio, Cubitt y Omri.', Icon: Tag, Component: BrandsSection },
  { id: 'categorias', group: 'web', label: 'Categorías', hint: 'Organización del catálogo.', Icon: FolderTree, Component: CategoriesSection },
  { id: 'ajustes', group: 'web', label: 'Ajustes del sitio', hint: 'Textos y datos generales de la web.', Icon: Settings, Component: SettingsSection },
  { id: 'tasa', group: 'config', label: 'Tasas de cambio', hint: 'Tasa paralela del día.', Icon: Banknote, Component: RatesSection },
  { id: 'ubicaciones', group: 'config', label: 'Ubicaciones', hint: 'Tiendas y almacenes.', Icon: MapPin, Component: LocationsSection, inventory: true },
  { id: 'usuarios', group: 'config', label: 'Usuarios', hint: 'Administradores y vendedores.', Icon: Users, Component: UsersSection },
];

const groupHash = (id) => `g-${id}`;

const currentHash = () => window.location.hash.replace('#', '');

export default function AdminApp() {
  if (!isSupabaseConfigured) {
    return (
      <div className="adm-center">
        <div className="adm-card adm-login">
          <h1>Falta configurar Supabase</h1>
          <p>
            Crea el archivo <code>.env.local</code> en la raíz del proyecto (usa <code>.env.example</code> como
            plantilla) con <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code>, y reinicia{' '}
            <code>npm run dev</code>.
          </p>
        </div>
      </div>
    );
  }
  return <AuthGate />;
}

function AuthGate() {
  const [session, setSession] = useState(undefined);
  const [isAdmin, setIsAdmin] = useState(null);
  const userId = session?.user?.id;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) {
      setIsAdmin(null);
      return undefined;
    }
    let cancelled = false;
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (!cancelled) setIsAdmin(!error && data === true);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const signOut = () => supabase.auth.signOut();

  if (session === undefined) return <div className="adm-center adm-muted">Cargando…</div>;
  if (!session) return <Login />;
  if (isAdmin === null) return <div className="adm-center adm-muted">Verificando permisos…</div>;
  if (!isAdmin) {
    return (
      <div className="adm-center">
        <div className="adm-card adm-login">
          <h1>Sin acceso</h1>
          <p>
            El usuario <strong>{session.user.email}</strong> no es administrador. Agrégalo a la tabla{' '}
            <code>admins</code> desde Supabase (ver <code>database/admin.sql</code>).
          </p>
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-block" onClick={signOut}>
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  return <AdminLayout email={session.user.email} onSignOut={signOut} />;
}

function AdminLayout({ email, onSignOut }) {
  return (
    <ErpProvider>
      <ErpShell email={email} onSignOut={onSignOut} />
    </ErpProvider>
  );
}

function GroupHome({ group, items }) {
  return (
    <section className="adm-section">
      <header className="adm-section-header">
        <div>
          <h1>{group.label}</h1>
          <p className="adm-intro">{group.intro}</p>
        </div>
      </header>
      <div className="erp-menu-grid">
        {items.map(({ id, label, hint, Icon }) => (
          <a key={id} href={`#${id}`} className="erp-menu-card">
            <span className="erp-menu-icon">
              <Icon size={18} strokeWidth={1.8} />
            </span>
            <strong>{label}</strong>
            <span>{hint}</span>
          </a>
        ))}
      </div>
    </section>
  );
}

function InventoryGate({ children }) {
  const { inventoryStatus, inventoryError, refreshInventory } = useErp();
  if (inventoryStatus === 'ready') return children;
  if (inventoryStatus === 'loading') return <p className="adm-muted">Cargando inventario…</p>;
  return (
    <section className="adm-section">
      <div className="adm-card">
        {inventoryStatus === 'missing' ? (
          <>
            <h2>Falta activar el módulo de inventario</h2>
            <p>
              Ejecuta <code>database/inventario.sql</code> en el SQL Editor de Supabase (después de{' '}
              <code>admin.sql</code>) y vuelve a intentarlo.
            </p>
          </>
        ) : (
          <>
            <h2>No se pudo cargar el inventario</h2>
            <p className="adm-muted">{inventoryError}</p>
          </>
        )}
        <button type="button" className="adm-btn adm-btn-secondary" onClick={refreshInventory}>
          Reintentar
        </button>
      </div>
    </section>
  );
}

function ErpShell({ email, onSignOut }) {
  const { isAdmin, user, staff, setStaffId, locationMap, refreshInventory } = useErp();
  const [hash, setHash] = useState(currentHash);
  const lastViewRef = useRef(undefined);

  useEffect(() => {
    const onHash = () => setHash(currentHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const allowed = SECTIONS.filter((s) => isAdmin || s.seller);
  const section = allowed.find((s) => s.id === hash) ?? null;
  const groupHome = GROUPS.find((g) => groupHash(g.id) === hash) ?? null;
  const groupItems = groupHome ? allowed.filter((s) => s.group === groupHome.id) : [];
  const home = groupHome && groupItems.length > 0 ? groupHome : null;
  const view = section ?? (home ? null : allowed[0]);
  const openGroupId = home?.id ?? view.group;
  const { Component } = view ?? {};
  const viewId = view?.id ?? null;
  const needsInventory = Boolean(view?.inventory);

  // Al entrar a otra pantalla de inventario se recargan los datos (otros
  // administradores o el catálogo pudieron cambiarlos). La primera carga la hace el proveedor.
  useEffect(() => {
    if (lastViewRef.current === viewId) return;
    const isFirst = lastViewRef.current === undefined;
    lastViewRef.current = viewId;
    if (!isFirst && needsInventory) refreshInventory();
  }, [viewId, needsInventory, refreshInventory]);

  return (
    <div className="adm-layout">
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <img src="/isotipo-negro-omri.png" alt="" />
          <span>Omri · Admin</span>
        </div>
        <nav className="erp-nav">
          <a href="#resumen" className={view?.id === 'resumen' ? 'is-active' : ''}>
            <LayoutDashboard size={16} strokeWidth={1.8} />
            Dashboard
          </a>
          {GROUPS.map((group) => {
            const items = allowed.filter((s) => s.group === group.id);
            if (items.length === 0) return null;
            const { Icon } = group;
            return (
              <a key={group.id} href={`#${groupHash(group.id)}`} className={openGroupId === group.id ? 'is-active' : ''}>
                <Icon size={16} strokeWidth={1.8} />
                {group.label}
              </a>
            );
          })}
        </nav>
        <div className="adm-sidebar-footer">
          <label className="erp-demo-switch">
            <span>Ver como (prueba)</span>
            <select id="demo-user" value={user.id} onChange={(e) => setStaffId(e.target.value)}>
              {staff
                .filter((s) => s.is_active)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.role === 'admin' ? 'Admin' : `Vendedor ${locationMap[s.location_id]?.name ?? ''}`}
                  </option>
                ))}
            </select>
          </label>
          <a href="/" target="_blank" rel="noreferrer" className="erp-footer-link">
            <ExternalLink size={14} /> Ver la web
          </a>
          <span className="adm-muted adm-small">{email}</span>
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-block" onClick={onSignOut}>
            Cerrar sesión
          </button>
        </div>
      </aside>
      <div className="erp-main-col">
        <main className="adm-main">
          {home ? (
            <GroupHome group={home} items={groupItems} />
          ) : needsInventory ? (
            <InventoryGate>
              <Component key={`${view.id}-${user.id}`} />
            </InventoryGate>
          ) : (
            <Component key={`${view.id}-${user.id}`} />
          )}
        </main>
      </div>
    </div>
  );
}

