-- =============================================================================
-- OMRI · Endurecimiento de seguridad
--
-- EJECUTAR DESPUÉS de disponibilidad_variantes.sql (SQL Editor de Supabase).
--
-- ANTES DE EJECUTAR la sección 2, despliega la versión del panel que pide el
-- código de verificación (Login con MFA). Si no, nadie podrá entrar al panel.
--
-- Qué hace:
--   1. Tablas y funciones NUEVAS nacen cerradas: nadie las ve por la API hasta
--      que se den permisos explícitos (como hace inventario.sql).
--   2. Ser administrador exige verificación en dos pasos (TOTP). Con solo la
--      contraseña, la base trata al usuario como un visitante.
--   3. El bucket «catalogo» solo acepta imágenes de hasta 5 MB.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Permisos por defecto de objetos futuros
--    Supabase da SELECT a anon/authenticated y EXECUTE a todos en cada tabla o
--    función nueva del esquema public. Si un módulo futuro (clientes, pedidos,
--    pagos) olvidara activar RLS, sus datos quedarían públicos.
--    A partir de aquí, cada archivo debe hacer sus propios GRANT.
--    No afecta a las tablas y funciones que ya existen.
-- -----------------------------------------------------------------------------
alter default privileges in schema public
  revoke select on tables from anon, authenticated;

alter default privileges in schema public
  revoke usage, select on sequences from anon, authenticated;

alter default privileges in schema public
  revoke execute on functions from public, anon;

-- -----------------------------------------------------------------------------
-- 2. Administrador = está en admins Y verificó el segundo factor (aal2)
--    Todas las políticas, funciones del inventario y el bucket usan is_admin(),
--    así que el requisito se aplica en todas partes a la vez.
--
--    Si pierdes el teléfono: Supabase > Authentication > Users > tu usuario >
--    borra el factor MFA y vuelve a entrar para registrarlo de nuevo.
-- -----------------------------------------------------------------------------
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.admins where user_id = auth.uid());
$$;

revoke execute on function is_admin() from public, anon;
grant  execute on function is_admin() to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Límites del bucket de imágenes
--    Sin SVG: puede llevar JavaScript y se sirve desde el dominio de Supabase.
-- -----------------------------------------------------------------------------
update storage.buckets
   set file_size_limit    = 5 * 1024 * 1024,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']
 where id = 'catalogo';

-- =============================================================================
-- Comprobaciones manuales en Supabase (no se pueden hacer desde SQL):
--   * Authentication > Sign In / Providers: desactiva "Allow new users to sign up".
--   * Authentication > Multi-Factor: TOTP habilitado (viene activo por defecto).
--   * Advisors > Security Advisor: sin avisos después de cada migración.
-- =============================================================================
