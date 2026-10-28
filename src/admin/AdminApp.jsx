import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  BarChart3,
  Boxes,
  ClipboardCheck,
  Contact,
  CreditCard,
  ExternalLink,
  FolderTree,
  Globe,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  PackagePlus,
  PanelLeftClose,
  PanelLeftOpen,
  Percent,
  Receipt,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Tag,
  Undo2,
  Users,
  Wallet,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import Login from './Login';
import MfaStep from './MfaStep';
import ProductsSection from './ProductsSection';
import { BrandsSection, CategoriesSection, RatesSection, SettingsSection } from './catalogSections';
import { ErpProvider } from './erp/ErpContext';
import { useErp } from './erp/context';
import { loadMe } from './erp/salesApi';
import DashboardSection from './erp/DashboardSection';
import PosScreen from './erp/pos/PosScreen';
import CustomersSection from './erp/CustomersSection';
import ReturnsSection from './erp/ReturnsSection';
import ReportsSection from './erp/ReportsSection';
import SalesHistorySection from './erp/SalesHistorySection';
import { MovementsSection, StockSection } from './erp/StockSections';
import { AdjustmentsSection, EntriesSection, TransfersSection } from './erp/InventoryDocs';
import { LocationsSection, PaymentMethodsSection, SalesSettingsSection, UsersSection } from './erp/ConfigSections';
import { CashHistorySection, CashSection } from './erp/CashSections';

const GROUPS = [
  { id: 'ventas', label: 'Ventas', Icon: ShoppingCart, intro: 'Cobra, consulta el historial y maneja la caja.' },
  { id: 'inventario', label: 'Inventario', Icon: Boxes, intro: 'Stock de las tiendas y el almacén.' },
  { id: 'web', label: 'Web', Icon: Globe, intro: 'Lo que se publica en la tienda.' },
  { id: 'config', label: 'Configuración', Icon: Settings, intro: 'Tasa de cambio, ubicaciones, ventas y usuarios.' },
];

// seller: true = también lo ve el vendedor. inventory: true = necesita el módulo de inventario cargado.
// Los ids se conservan para no romper enlaces (#ventas sigue siendo el historial).
const SECTIONS = [
  { id: 'resumen', group: 'inicio', label: 'Dashboard', Icon: LayoutDashboard, Component: DashboardSection, inventory: true },
  { id: 'nueva-venta', group: 'ventas', label: 'Nueva venta', hint: 'Cobra y descuenta el stock de la tienda.', Icon: ShoppingCart, Component: PosScreen, seller: true, inventory: true },
  { id: 'ventas', group: 'ventas', label: 'Historial', hint: 'Consulta las ventas y anula si hubo un error.', Icon: Receipt, Component: SalesHistorySection, seller: true, inventory: true },
  { id: 'devoluciones', group: 'ventas', label: 'Devoluciones', hint: 'Reintegros y notas de crédito.', Icon: Undo2, Component: ReturnsSection, inventory: true },
  { id: 'clientes', group: 'ventas', label: 'Clientes', hint: 'Datos y compras de cada cliente.', Icon: Contact, Component: CustomersSection, inventory: true },
  { id: 'caja', group: 'ventas', label: 'Caja', hint: 'Abre, registra retiros y cierra el turno.', Icon: Wallet, Component: CashSection, seller: true, inventory: true },
  { id: 'cierres', group: 'ventas', label: 'Cierres', hint: 'Esperado contra contado de cada turno.', Icon: ClipboardCheck, Component: CashHistorySection, inventory: true },
  { id: 'reportes', group: 'ventas', label: 'Reportes', hint: 'Por producto, forma de pago y vendedor, con margen.', Icon: BarChart3, Component: ReportsSection, inventory: true },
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
  { id: 'formas-pago', group: 'config', label: 'Formas de pago', hint: 'Efectivo, pago móvil, Zelle…', Icon: CreditCard, Component: PaymentMethodsSection, inventory: true },
  { id: 'config-ventas', group: 'config', label: 'Ventas', hint: 'Descuento máximo de los vendedores.', Icon: Percent, Component: SalesSettingsSection, inventory: true },
  { id: 'usuarios', group: 'config', label: 'Usuarios', hint: 'Administradores y vendedores.', Icon: Users, Component: UsersSection },
];

const groupHash = (id) => `g-${id}`;

const SIDEBAR_KEY = 'omri-sidebar-collapsed';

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
  const [mfaVerified, setMfaVerified] = useState(null);
  const [me, setMe] = useState(undefined); // undefined = cargando · null = sin acceso
  const [meError, setMeError] = useState('');
  const userId = session?.user?.id;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, []);

  // La base solo reconoce al administrador con el segundo factor (aal2).
  useEffect(() => {
    setMfaVerified(null);
    if (!userId) return undefined;
    let cancelled = false;
    supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data, error }) => {
      if (!cancelled) setMfaVerified(!error && data.currentLevel === 'aal2');
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    setMe(undefined);
    setMeError('');
    if (!userId || !mfaVerified) return undefined;
    let cancelled = false;
    loadMe(userId)
      .then((profile) => {
        if (!cancelled) setMe(profile?.is_active ? profile : null);
      })
      .catch((error) => {
        if (cancelled) return;
        setMeError(error?.code === 'PGRST205' ? 'Falta ejecutar database/ventas.sql en Supabase.' : error.message);
        setMe(null);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, mfaVerified]);

  const signOut = () => supabase.auth.signOut();

  if (session === undefined) return <div className="adm-center adm-muted">Cargando…</div>;
  if (!session) return <Login />;
  if (mfaVerified === null) return <div className="adm-center adm-muted">Verificando sesión…</div>;
  if (!mfaVerified) {
    return <MfaStep email={session.user.email} onVerified={() => setMfaVerified(true)} onSignOut={signOut} />;
  }
  if (me === undefined) return <div className="adm-center adm-muted">Verificando permisos…</div>;
  if (!me) {
    return (
      <div className="adm-center">
        <div className="adm-card adm-login">
          <h1>Sin acceso</h1>
          <p>
            {meError || (
              <>
                El usuario <strong>{session.user.email}</strong> no tiene acceso al panel o está desactivado. Pide a un
                administrador que lo agregue en Configuración › Usuarios.
              </>
            )}
          </p>
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-block" onClick={signOut}>
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  return <AdminLayout me={me} email={session.user.email} onSignOut={signOut} />;
}

function AdminLayout({ me, email, onSignOut }) {
  return (
    <ErpProvider me={me}>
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
              Ejecuta en el SQL Editor de Supabase los archivos de <code>database/</code> que falten{' '}
              (<code>inventario.sql</code>, <code>ventas.sql</code>, <code>descuentos.sql</code>, <code>pagos_caja.sql</code>, <code>clientes.sql</code>, <code>devoluciones.sql</code>) y vuelve a intentarlo.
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
  const { isAdmin, user, locationMap, refreshInventory } = useErp();
  const [hash, setHash] = useState(currentHash);
  const lastViewRef = useRef(undefined);
  // Menú plegado (solo íconos); se recuerda en este navegador.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === '1');
  const toggleCollapsed = () =>
    setCollapsed((prev) => {
      localStorage.setItem(SIDEBAR_KEY, prev ? '0' : '1');
      return !prev;
    });

  useEffect(() => {
    const onHash = () => setHash(currentHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const allowed = SECTIONS.filter((s) => isAdmin || s.seller);
  const section = allowed.find((s) => s.id === hash) ?? null;
  const groupHome = GROUPS.find((g) => groupHash(g.id) === hash) ?? null;
  const groupItems = groupHome ? allowed.filter((s) => s.group === groupHome.id) : [];
  const home = groupHome && groupItems.length > 1 ? groupHome : null;
  const view = section ?? (groupItems.length === 1 ? groupItems[0] : home ? null : allowed[0]);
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

  const isPos = viewId === 'nueva-venta';
  const roleLabel = isAdmin ? 'Administrador' : `Vendedor · ${locationMap[user.location_id]?.name ?? ''}`;

  return (
    <div className={`adm-layout ${collapsed ? 'is-collapsed' : ''}`}>
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <img src="/isotipo-negro-omri.png" alt="" />
          <span className="adm-nav-label">Omri · Admin</span>
          <button
            type="button"
            className="adm-collapse-btn"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expandir menú' : 'Plegar menú'}
            title={collapsed ? 'Expandir menú' : 'Plegar menú'}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
        </div>
        <nav className="erp-nav">
          {isAdmin && (
            <a href="#resumen" className={view?.id === 'resumen' ? 'is-active' : ''} title={collapsed ? 'Dashboard' : undefined}>
              <LayoutDashboard size={18} strokeWidth={1.8} />
              <span className="adm-nav-label">Dashboard</span>
            </a>
          )}
          {GROUPS.map((group) => {
            const items = allowed.filter((s) => s.group === group.id);
            if (items.length === 0) return null;
            const { Icon } = group;
            const targetHash = items.length === 1 ? items[0].id : groupHash(group.id);
            return (
              <a
                key={group.id}
                href={`#${targetHash}`}
                className={openGroupId === group.id ? 'is-active' : ''}
                title={collapsed ? group.label : undefined}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span className="adm-nav-label">{group.label}</span>
              </a>
            );
          })}
        </nav>
        <div className="adm-sidebar-footer">
          <a href="/" target="_blank" rel="noreferrer" className="erp-footer-link" title={collapsed ? 'Ver la web' : undefined}>
            <ExternalLink size={16} /> <span className="adm-nav-label">Ver la web</span>
          </a>
          <span className="adm-muted adm-small adm-nav-label">
            {email}
            <br />
            {roleLabel}
          </span>
          <button
            type="button"
            className="adm-btn adm-btn-secondary adm-btn-block adm-signout"
            onClick={onSignOut}
            title={collapsed ? `Cerrar sesión (${email})` : undefined}
          >
            <LogOut size={16} />
            <span className="adm-nav-label">Cerrar sesión</span>
          </button>
        </div>
      </aside>
      <div className="erp-main-col">
        <main className={`adm-main ${isPos ? 'is-flush' : ''}`}>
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

