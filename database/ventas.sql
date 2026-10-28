-- =============================================================================
-- OMRI · USUARIOS con rol y VENTAS reales
--
-- EJECUTAR DESPUÉS de seguridad.sql (SQL Editor de Supabase).
--
-- Usuarios (tabla staff, reemplaza a admins):
--   * admin    : todo, como hasta ahora.
--   * vendedor : vende solo en su tienda, ve las existencias y sus propias ventas.
--                No ve costos, utilidad, entradas, ajustes ni movimientos.
--   Ambos necesitan verificación en dos pasos (aal2).
--   La cuenta se crea en Supabase › Authentication › Users; el panel le asigna
--   el rol por correo (staff_save).
--
-- Ventas:
--   sales ──< sale_lines ── sale_line_costs (costo, privado del admin)
--   * Solo sales_register crea ventas: descuenta stock en el mismo COMMIT y
--     deja el movimiento 'venta' (V-1001 …) en el libro.
--   * El vendedor siempre cobra el precio de lista; el admin puede cambiarlo.
--   * La tasa del día se congela en la venta.
--   * Una venta no se borra: el admin la anula (sales_void) y el stock vuelve.
-- =============================================================================

-- =============================================================================
-- 1. USUARIOS
-- =============================================================================
create type staff_role as enum ('admin', 'vendedor');

create table staff (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  name        text not null check (btrim(name) <> ''),
  email       text not null,
  role        staff_role not null,
  location_id uuid references locations(id),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint seller_needs_store check (role = 'admin' or location_id is not null)
);

create trigger trg_staff_updated before update on staff
  for each row execute function set_updated_at();

-- Los administradores actuales pasan a staff.
insert into staff (user_id, name, email, role)
select a.user_id, coalesce(nullif(u.raw_user_meta_data ->> 'name', ''), split_part(u.email, '@', 1)), u.email, 'admin'
  from admins a
  join auth.users u on u.id = a.user_id;

-- Usuario activo del panel con el segundo factor verificado.
create or replace function current_staff() returns staff
language sql stable security definer set search_path = public
as $$
  select s.*
    from staff s
   where s.user_id = auth.uid()
     and s.is_active
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public
as $$
  select (current_staff()).user_id is not null;
$$;

-- Mismo nombre que antes: todas las políticas existentes siguen funcionando.
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select (current_staff()).role = 'admin'), false);
$$;

drop table admins;

-- Alta o edición de un usuario. La cuenta debe existir en Authentication.
create or replace function staff_save(
  p_email       text,
  p_name        text,
  p_role        text,
  p_location_id uuid,
  p_is_active   boolean default true
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid;
  v_role staff_role;
begin
  perform inventory_assert_admin();

  select id into v_user from auth.users where lower(email) = lower(btrim(p_email));
  if v_user is null then
    raise exception 'No existe una cuenta con el correo %. Créala primero en Supabase › Authentication › Users.', btrim(p_email);
  end if;

  if p_role is null or p_role not in ('admin', 'vendedor') then
    raise exception 'Rol inválido.';
  end if;
  v_role := p_role::staff_role;

  if v_role = 'vendedor' then
    if p_location_id is null then
      raise exception 'Un vendedor debe tener una tienda asignada.';
    end if;
    perform inventory_location_name(p_location_id);
  end if;

  if v_user = auth.uid() and (v_role <> 'admin' or not coalesce(p_is_active, true)) then
    raise exception 'No puedes quitarte el rol de administrador ni desactivarte a ti mismo.';
  end if;

  insert into staff (user_id, name, email, role, location_id, is_active)
  values (
    v_user,
    btrim(p_name),
    lower(btrim(p_email)),
    v_role,
    case when v_role = 'vendedor' then p_location_id end,
    coalesce(p_is_active, true)
  )
  on conflict (user_id) do update
     set name        = excluded.name,
         email       = excluded.email,
         role        = excluded.role,
         location_id = excluded.location_id,
         is_active   = excluded.is_active;

  return v_user;
end;
$$;

-- =============================================================================
-- 2. VENTAS
-- =============================================================================
create type sale_channel as enum ('tienda', 'whatsapp', 'instagram');
create type sale_status  as enum ('confirmada', 'anulada');

create table sales (
  id                uuid primary key default gen_random_uuid(),
  number            int  generated always as identity (start with 1001) unique,
  location_id       uuid not null references locations(id),
  channel           sale_channel not null default 'tienda',
  seller_id         uuid not null references staff(user_id),
  status            sale_status not null default 'confirmada',
  exchange_rate_ves numeric(14,4) not null check (exchange_rate_ves > 0),
  total_usd         numeric(12,2) not null check (total_usd >= 0),
  total_ves         numeric(14,2) not null check (total_ves >= 0),
  created_by        uuid references auth.users(id) on delete set null,
  created_by_email  text,
  placed_at         timestamptz not null default now(),
  voided_at         timestamptz,
  voided_by_email   text,
  void_reason       text,
  constraint sale_void_complete check ((status = 'anulada') = (voided_at is not null))
);
create index sales_placed_idx   on sales (placed_at desc);
create index sales_seller_idx   on sales (seller_id, placed_at desc);
create index sales_location_idx on sales (location_id, placed_at desc);

create table sale_lines (
  id             uuid primary key default gen_random_uuid(),
  sale_id        uuid not null references sales(id),
  variant_id     uuid not null references product_variants(id),
  quantity       int  not null check (quantity > 0),
  list_price_usd numeric(12,2) not null check (list_price_usd >= 0),
  unit_price_usd numeric(12,2) not null check (unit_price_usd > 0),
  unique (sale_id, variant_id)
);

-- Separado de sale_lines porque el vendedor lee sus líneas pero no el costo.
create table sale_line_costs (
  sale_line_id  uuid primary key references sale_lines(id),
  unit_cost_usd numeric(12,4) not null check (unit_cost_usd >= 0)
);

alter table inventory_movements add column sale_id uuid references sales(id);

-- inventory_apply recibe también la venta. Las funciones de inventario lo
-- llaman con parámetros con nombre, así que no cambian.
drop function inventory_apply(uuid, uuid, int, movement_reason, text, uuid, uuid, uuid);

create function inventory_apply(
  p_variant_id    uuid,
  p_location_id   uuid,
  p_delta         int,
  p_reason        movement_reason,
  p_reference     text,
  p_entry_id      uuid default null,
  p_transfer_id   uuid default null,
  p_adjustment_id uuid default null,
  p_sale_id       uuid default null
) returns int
language plpgsql set search_path = public
as $$
declare
  v_qty int;
  v_new int;
begin
  select quantity into v_qty
    from stock_levels
   where variant_id = p_variant_id and location_id = p_location_id
     for update;

  v_new := coalesce(v_qty, 0) + p_delta;
  if v_new < 0 then
    raise exception 'No hay stock suficiente de % en % (quedan %).',
      (select sku from product_variants where id = p_variant_id),
      (select name from locations where id = p_location_id),
      coalesce(v_qty, 0);
  end if;

  insert into stock_levels (variant_id, location_id, quantity)
  values (p_variant_id, p_location_id, v_new)
  on conflict (variant_id, location_id)
  do update set quantity = excluded.quantity, updated_at = now();

  insert into inventory_movements (
    variant_id, location_id, delta, balance_after, reason, reference,
    entry_id, transfer_id, adjustment_id, sale_id, created_by, created_by_email
  ) values (
    p_variant_id, p_location_id, p_delta, v_new, p_reason, p_reference,
    p_entry_id, p_transfer_id, p_adjustment_id, p_sale_id, auth.uid(), auth.jwt() ->> 'email'
  );

  return v_new;
end;
$$;

-- Registrar una venta.
-- p_lines: [{ "variant_id": uuid, "quantity": int, "unit_price": numeric }]
--   unit_price solo se respeta si quien vende es admin; si no, precio de lista.
-- p_seller_id / p_location_id: el vendedor siempre vende como él mismo y en su
--   tienda; el admin puede registrar a nombre de otro.
create or replace function sales_register(
  p_lines       jsonb,
  p_channel     text default 'tienda',
  p_seller_id   uuid default null,
  p_location_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_me       staff;
  v_seller   staff;
  v_location uuid;
  v_channel  sale_channel;
  v_rate     numeric;
  v_variants uuid[];
  v_sale     sales;
  v_line     record;
  v_list     numeric;
  v_price    numeric;
  v_line_id  uuid;
  v_total    numeric := 0;
begin
  v_me := current_staff();
  if v_me.user_id is null then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  if v_me.role = 'admin' and p_seller_id is not null then
    select * into v_seller from staff where user_id = p_seller_id and is_active;
    if not found then
      raise exception 'El vendedor no existe o está inactivo.';
    end if;
  else
    v_seller := v_me;
  end if;

  v_location := case
    when v_me.role = 'vendedor' then v_me.location_id
    else coalesce(v_seller.location_id, p_location_id)
  end;
  if v_location is null then
    raise exception 'Elige la ubicación desde la que se vende.';
  end if;
  perform inventory_location_name(v_location);

  if p_channel is null or p_channel not in (select unnest(enum_range(null::sale_channel))::text) then
    raise exception 'Canal de venta inválido.';
  end if;
  v_channel := p_channel::sale_channel;

  select rate_ves into v_rate from exchange_rates order by effective_at desc limit 1;
  if v_rate is null then
    raise exception 'Registra la tasa de cambio del día antes de vender.';
  end if;

  v_variants := inventory_line_variants(p_lines);

  for v_line in select * from jsonb_to_recordset(p_lines) as l(variant_id uuid, quantity int, unit_price numeric) loop
    if v_line.quantity is null or v_line.quantity <= 0 then
      raise exception 'Las cantidades deben ser mayores que 0.';
    end if;
    if v_me.role = 'admin' and v_line.unit_price is not null and v_line.unit_price <= 0 then
      raise exception 'Los precios deben ser mayores que 0.';
    end if;
  end loop;

  insert into sales (location_id, channel, seller_id, exchange_rate_ves, total_usd, total_ves, created_by, created_by_email)
  values (v_location, v_channel, v_seller.user_id, v_rate, 0, 0, auth.uid(), auth.jwt() ->> 'email')
  returning * into v_sale;

  perform inventory_lock_rows(v_variants, array[v_location]);

  for v_line in
    select * from jsonb_to_recordset(p_lines) as l(variant_id uuid, quantity int, unit_price numeric)
    order by variant_id
  loop
    select p.price_usd into v_list
      from product_variants v
      join products p on p.id = v.product_id
     where v.id = v_line.variant_id;

    v_price := round(case when v_me.role = 'admin' then coalesce(v_line.unit_price, v_list) else v_list end, 2);
    if v_price <= 0 then
      raise exception 'El producto % no tiene precio.', (select sku from product_variants where id = v_line.variant_id);
    end if;

    insert into sale_lines (sale_id, variant_id, quantity, list_price_usd, unit_price_usd)
    values (v_sale.id, v_line.variant_id, v_line.quantity, v_list, v_price)
    returning id into v_line_id;

    insert into sale_line_costs (sale_line_id, unit_cost_usd)
    values (v_line_id, coalesce((select avg_cost_usd from variant_costs where variant_id = v_line.variant_id), 0));

    perform inventory_apply(v_line.variant_id, v_location, -v_line.quantity, 'venta',
                            'V-' || v_sale.number, p_sale_id => v_sale.id);

    v_total := v_total + v_price * v_line.quantity;
  end loop;

  update sales
     set total_usd = round(v_total, 2),
         total_ves = round(v_total * v_rate, 2)
   where id = v_sale.id
  returning * into v_sale;

  return jsonb_build_object(
    'id', v_sale.id, 'number', v_sale.number,
    'total_usd', v_sale.total_usd, 'total_ves', v_sale.total_ves
  );
end;
$$;

-- Anular una venta (solo admin). El stock vuelve a la ubicación de la venta.
create or replace function sales_void(p_sale_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_sale     sales;
  v_variants uuid[];
  v_line     record;
begin
  perform inventory_assert_admin();

  select * into v_sale from sales where id = p_sale_id for update;
  if not found then
    raise exception 'La venta no existe.';
  end if;
  if v_sale.status = 'anulada' then
    raise exception 'La venta V-% ya está anulada.', v_sale.number;
  end if;
  perform inventory_location_name(v_sale.location_id);

  select array_agg(variant_id order by variant_id) into v_variants from sale_lines where sale_id = v_sale.id;
  perform inventory_lock_rows(v_variants, array[v_sale.location_id]);

  for v_line in select variant_id, quantity from sale_lines where sale_id = v_sale.id order by variant_id loop
    perform inventory_apply(v_line.variant_id, v_sale.location_id, v_line.quantity, 'anulacion',
                            'V-' || v_sale.number, p_sale_id => v_sale.id);
  end loop;

  update sales
     set status          = 'anulada',
         voided_at       = now(),
         voided_by_email = auth.jwt() ->> 'email',
         void_reason     = coalesce(nullif(btrim(p_reason), ''), 'Sin motivo')
   where id = v_sale.id;

  return jsonb_build_object('id', v_sale.id, 'number', v_sale.number);
end;
$$;

-- =============================================================================
-- 3. PERMISOS
--    seguridad.sql dejó cerradas las tablas nuevas: aquí se abre lo justo.
-- =============================================================================
alter table staff           enable row level security;
alter table sales           enable row level security;
alter table sale_lines      enable row level security;
alter table sale_line_costs enable row level security;

revoke all on staff, sales, sale_lines, sale_line_costs from anon, authenticated;
grant select on staff, sales, sale_lines, sale_line_costs to authenticated;

create policy "cada usuario ve su ficha, el admin ve todas" on staff
  for select to authenticated
  using (user_id = (select auth.uid()) or (select is_admin()));

create policy "admin ve todas las ventas, el vendedor las suyas" on sales
  for select to authenticated
  using ((select is_admin()) or (seller_id = (select auth.uid()) and (select is_staff())));

-- La subconsulta pasa por la política de sales: hereda la misma regla.
create policy "lineas de las ventas visibles" on sale_lines
  for select to authenticated
  using (exists (select 1 from sales s where s.id = sale_id));

create policy "admin lee costos de ventas" on sale_line_costs
  for select to authenticated
  using ((select is_admin()));

-- El vendedor necesita ver tiendas y existencias para vender (no costos), y puede actualizar la tasa.
create policy "personal lee ubicaciones" on locations
  for select to authenticated using ((select is_staff()));

create policy "personal lee existencias" on stock_levels
  for select to authenticated using ((select is_staff()));

create policy "personal gestiona tasas" on exchange_rates
  for all to authenticated using ((select is_staff())) with check ((select is_staff()));

-- Funciones internas.
revoke execute on function
  current_staff(),
  inventory_apply(uuid, uuid, int, movement_reason, text, uuid, uuid, uuid, uuid)
from public, anon, authenticated;

revoke execute on function is_staff() from public, anon;
grant  execute on function is_staff() to authenticated;

-- Operaciones: dentro de cada una se valida el rol.
revoke execute on function
  staff_save(text, text, text, uuid, boolean),
  sales_register(jsonb, text, uuid, uuid),
  sales_void(uuid, text)
from public, anon;

grant execute on function
  staff_save(text, text, text, uuid, boolean),
  sales_register(jsonb, text, uuid, uuid),
  sales_void(uuid, text)
to authenticated;

-- =============================================================================
-- 4. PRIMEROS PASOS
--    a) Supabase › Authentication › Users › "Add user": crea la cuenta del vendedor.
--    b) Panel › Configuración › Usuarios: asígnale rol y tienda con ese correo.
--    c) La primera vez que entre, el panel le pedirá activar la verificación en
--       dos pasos con su teléfono.
-- =============================================================================
