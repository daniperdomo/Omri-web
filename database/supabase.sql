-- =============================================================================
-- OMRI · Seguridad para Supabase
--
-- EJECUTAR DESPUÉS de schema.sql (SQL Editor de Supabase).
-- Solo funciona en Supabase: usa los roles anon / authenticated / service_role.
--
-- Por qué es necesario:
--   Supabase expone automáticamente las tablas del esquema "public" por internet
--   (API REST). Sin RLS, cualquiera con la clave pública podría leer, modificar o
--   borrar el catálogo. Este archivo deja la web en SOLO LECTURA.
--
-- Quién puede qué:
--   * Visitantes de la web (anon) y usuarios con sesión (authenticated):
--       solo LEER lo que está activo.
--   * Panel de Supabase, clave service_role y conexiones directas con el rol
--       postgres (tu futuro ERP): ignoran RLS, pueden todo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Activar RLS en todas las tablas
--    Con RLS activo y sin política de escritura, nadie escribe vía la API pública.
-- -----------------------------------------------------------------------------
alter table brands           enable row level security;
alter table categories       enable row level security;
alter table products         enable row level security;
alter table product_variants enable row level security;
alter table product_images   enable row level security;
alter table exchange_rates   enable row level security;
alter table site_settings    enable row level security;

-- -----------------------------------------------------------------------------
-- 2. Lectura pública, solo de lo que está activo
--
--    Las subconsultas de una política también pasan por RLS. Por eso la
--    visibilidad se hereda en cadena sin repetir condiciones:
--      marca inactiva  -> sus categorías no se ven
--      -> sus productos no se ven -> sus variantes no se ven -> sus imágenes no se ven
-- -----------------------------------------------------------------------------
create policy "lectura publica de marcas"
  on brands for select to anon, authenticated
  using (is_active);

create policy "lectura publica de categorias"
  on categories for select to anon, authenticated
  using (is_active and exists (select 1 from brands b where b.id = brand_id));

create policy "lectura publica de productos"
  on products for select to anon, authenticated
  using (is_active and exists (select 1 from categories c where c.id = category_id));

create policy "lectura publica de variantes"
  on product_variants for select to anon, authenticated
  using (exists (select 1 from products p where p.id = product_id));

create policy "lectura publica de imagenes"
  on product_images for select to anon, authenticated
  using (exists (select 1 from product_variants v where v.id = variant_id));

create policy "lectura publica de tasas"
  on exchange_rates for select to anon, authenticated
  using (true);

-- ATENCIÓN: todo lo que guardes en site_settings será público.
-- No guardes aquí claves, contraseñas ni datos privados.
create policy "lectura publica de ajustes"
  on site_settings for select to anon, authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 3. Defensa adicional: quitar permisos de escritura a los roles públicos
--    (Supabase los concede por defecto). Si RLS fallara, los permisos siguen
--    impidiendo escribir.
-- -----------------------------------------------------------------------------
revoke insert, update, delete, truncate
  on all tables in schema public from anon, authenticated;

-- Lo mismo para tablas que se creen en el futuro (por ejemplo, módulos del ERP).
alter default privileges in schema public
  revoke insert, update, delete, truncate on tables from anon, authenticated;
