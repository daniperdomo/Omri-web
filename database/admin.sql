-- =============================================================================
-- OMRI · Permisos del panel administrativo (Supabase)
--
-- EJECUTAR DESPUÉS de schema.sql y supabase.sql (SQL Editor de Supabase).
--
-- Resultado:
--   * Visitantes: siguen leyendo solo lo activo (sin cambios).
--   * Usuarios que estén en la tabla admins: leen todo (también lo inactivo)
--     y pueden crear, editar y borrar.
--   * Cualquier otro usuario con sesión: igual que un visitante.
--
-- Para darte acceso, al final de este archivo está el INSERT a ejecutar.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Lista de administradores
-- -----------------------------------------------------------------------------
create table admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table admins enable row level security;

create policy "cada usuario ve su propia fila"
  on admins for select to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update, delete, truncate on admins from anon, authenticated;

-- security definer: consulta admins sin depender de sus políticas RLS
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

revoke execute on function is_admin() from public, anon;
grant  execute on function is_admin() to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Escritura en el catálogo solo para administradores
--    (supabase.sql quitó estos permisos; se devuelven y RLS limita a admins)
-- -----------------------------------------------------------------------------
grant insert, update, delete
  on brands, categories, products, product_variants, product_images,
     exchange_rates, site_settings
  to authenticated;

create policy "admin gestiona marcas"     on brands           for all to authenticated using ((select is_admin())) with check ((select is_admin()));
create policy "admin gestiona categorias" on categories       for all to authenticated using ((select is_admin())) with check ((select is_admin()));
create policy "admin gestiona productos"  on products         for all to authenticated using ((select is_admin())) with check ((select is_admin()));
create policy "admin gestiona variantes"  on product_variants for all to authenticated using ((select is_admin())) with check ((select is_admin()));
create policy "admin gestiona imagenes"   on product_images   for all to authenticated using ((select is_admin())) with check ((select is_admin()));
create policy "admin gestiona tasas"      on exchange_rates   for all to authenticated using ((select is_admin())) with check ((select is_admin()));
create policy "admin gestiona ajustes"    on site_settings    for all to authenticated using ((select is_admin())) with check ((select is_admin()));

-- -----------------------------------------------------------------------------
-- 3. Crear producto + variantes en una sola transacción
--    La API de Supabase ejecuta cada petición en su propia transacción; como un
--    producto no puede existir sin variantes, ambos se insertan aquí juntos.
--    security invoker: se aplican las políticas RLS del usuario que la llama.
-- -----------------------------------------------------------------------------
create or replace function admin_create_product(product jsonb, variants jsonb)
returns uuid
language plpgsql security invoker set search_path = public
as $$
declare
  new_id uuid;
begin
  if not (select is_admin()) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  if jsonb_typeof(variants) <> 'array' or jsonb_array_length(variants) = 0 then
    raise exception 'El producto debe tener al menos una variante' using errcode = '23514';
  end if;

  insert into products (
    category_id, slug, title, subtitle, description, price_usd, gender,
    availability, badge_label, badge_type, features, specifications,
    is_featured, sort_order, published_at, is_active
  )
  select
    p.category_id, p.slug, p.title, p.subtitle, p.description, p.price_usd,
    coalesce(p.gender, 'unisex'), coalesce(p.availability, 'disponible'),
    p.badge_label, p.badge_type, coalesce(p.features, '{}'),
    coalesce(p.specifications, '[]'), coalesce(p.is_featured, false),
    coalesce(p.sort_order, 0), p.published_at, coalesce(p.is_active, true)
  from jsonb_populate_record(null::products, product) as p
  returning id into new_id;

  insert into product_variants (product_id, sku, name, hex, sort_order)
  select new_id, v.sku, nullif(v.name, ''), nullif(v.hex, ''), coalesce(v.sort_order, 0)
  from jsonb_to_recordset(variants) as v(sku text, name text, hex text, sort_order int);

  return new_id;
end;
$$;

revoke execute on function admin_create_product(jsonb, jsonb) from public, anon;
grant  execute on function admin_create_product(jsonb, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Almacenamiento de imágenes (bucket público "catalogo")
--    Cualquiera puede VER las imágenes (la web las necesita); solo admins suben,
--    reemplazan o borran.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('catalogo', 'catalogo', true)
on conflict (id) do nothing;

create policy "admin gestiona archivos del catalogo"
  on storage.objects for all to authenticated
  using      (bucket_id = 'catalogo' and (select public.is_admin()))
  with check (bucket_id = 'catalogo' and (select public.is_admin()));

-- =============================================================================
-- 5. DARTE ACCESO (ejecutar aparte, una vez):
--    a) Supabase > Authentication > Users > "Add user": crea tu usuario con
--       correo y contraseña.
--    b) Ejecuta, con tu correo:
--
--    insert into admins (user_id)
--    select id from auth.users where email = 'tu-correo@ejemplo.com';
-- =============================================================================
