import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import Login from './Login';
import ProductsSection from './ProductsSection';
import { BrandsSection, CategoriesSection, RatesSection, SettingsSection } from './catalogSections';

const SECTIONS = [
  { id: 'productos', label: 'Productos', Component: ProductsSection },
  { id: 'marcas', label: 'Marcas', Component: BrandsSection },
  { id: 'categorias', label: 'Categorías', Component: CategoriesSection },
  { id: 'tasa', label: 'Tasa de cambio', Component: RatesSection },
  { id: 'ajustes', label: 'Ajustes del sitio', Component: SettingsSection },
];

const sectionFromHash = () => {
  const hash = window.location.hash.replace('#', '');
  return SECTIONS.some((s) => s.id === hash) ? hash : SECTIONS[0].id;
};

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
  const [active, setActive] = useState(sectionFromHash);

  useEffect(() => {
    const onHash = () => setActive(sectionFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const { Component } = SECTIONS.find((s) => s.id === active);

  return (
    <div className="adm-layout">
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <img src="/isotipo-negro-omri.png" alt="" />
          <span>Omri · Admin</span>
        </div>
        <nav>
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className={s.id === active ? 'is-active' : ''}>
              {s.label}
            </a>
          ))}
        </nav>
        <div className="adm-sidebar-footer">
          <a href="/" target="_blank" rel="noreferrer">Ver la web ↗</a>
          <span className="adm-muted adm-small">{email}</span>
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-block" onClick={onSignOut}>
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="adm-main">
        <Component key={active} />
      </main>
    </div>
  );
}
