-- =============================================================================
-- OMRI · Módulo de INVENTARIO (base del mini ERP)
--
-- EJECUTAR DESPUÉS de schema.sql, supabase.sql y admin.sql (SQL Editor de Supabase).
-- Después de este archivo: disponibilidad.sql.
--
-- Modelo:
--   locations ──< stock_levels >── product_variants      (existencia actual)
--   product_variants ── variant_costs                     (costo promedio, privado)
--   stock_entries     ──< stock_entry_lines               (E-1, E-2 …)
--   stock_transfers   ──< stock_transfer_lines            (T-1, T-2 …)
--   stock_adjustments ──< stock_adjustment_lines          (A-1, A-2 …)
--   inventory_movements                                   (libro: cada unidad que entra o sale)
--
-- Reglas:
--   * Nadie escribe stock directamente. Solo las funciones inventory_register_*
--     cambian existencias, y cada cambio deja su movimiento en el mismo COMMIT.
--   * El stock nunca queda negativo (check + bloqueo de filas).
--   * Movimientos y documentos no se editan ni se borran.
--   * El costo promedio es global por SKU y lo recalcula cada entrada.
--   * Cantidades y costos son privados: solo los administradores los leen.
--     La web solo ve products.availability.
--   * Disponibilidad en la web: cuando el stock total de un producto pasa de 0 a
--     más (o al revés), products.availability cambia sola a 'disponible' o
--     'agotado'. 'proximamente' se respeta mientras no haya stock.
--     Un producto que nunca tuvo movimientos conserva la disponibilidad manual.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type location_type     as enum ('tienda', 'almacen');
create type movement_reason   as enum ('entrada', 'transferencia', 'ajuste', 'venta', 'anulacion');
create type adjustment_reason as enum ('conteo', 'merma', 'perdida', 'otro');

-- =============================================================================
-- 1. UBICACIONES
-- =============================================================================
create table locations (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (btrim(name) <> ''),
  type       location_type not null default 'tienda',
  sort_order int     not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index locations_name_uq on locations (lower(btrim(name)));

create trigger trg_locations_updated before update on locations
  for each row execute function set_updated_at();

-- =============================================================================
-- 2. EXISTENCIAS Y COSTO
-- =============================================================================
-- Sin fila = 0 unidades. Una variante o ubicación con historial de inventario
-- no se puede borrar.
create table stock_levels (
  variant_id  uuid not null references product_variants(id),
  location_id uuid not null references locations(id),
  quantity    int  not null default 0 check (quantity >= 0),
  updated_at  timestamptz not null default now(),
  primary key (variant_id, location_id)
);
create index stock_levels_location_idx on stock_levels (location_id);

-- Separado de product_variants porque esa tabla es de lectura pública.
create table variant_costs (
  variant_id   uuid primary key references product_variants(id) on delete cascade,
  avg_cost_usd numeric(12,4) not null default 0 check (avg_cost_usd >= 0),
  updated_at   timestamptz not null default now()
);

-- =============================================================================
-- 3. DOCUMENTOS
-- =============================================================================
create table stock_entries (
  id                uuid primary key default gen_random_uuid(),
  number            int  generated always as identity unique,
  location_id       uuid not null references locations(id),
  supplier          text,
  cost_currency     text not null default 'usd' check (cost_currency in ('usd', 'ves')),
  exchange_rate_ves numeric(14,4) check (exchange_rate_ves > 0),
  created_by        uuid references auth.users(id) on delete set null,
  created_by_email  text,
  created_at        timestamptz not null default now(),
  constraint entry_ves_needs_rate check (cost_currency = 'usd' or exchange_rate_ves is not null)
);
create index stock_entries_created_idx on stock_entries (created_at desc);

create table stock_entry_lines (
  id            uuid primary key default gen_random_uuid(),
  entry_id      uuid not null references stock_entries(id),
  variant_id    uuid not null references product_variants(id),
  quantity      int  not null check (quantity > 0),
  unit_cost_usd numeric(12,4) not null check (unit_cost_usd >= 0),
  unique (entry_id, variant_id)
);

create table stock_transfers (
  id               uuid primary key default gen_random_uuid(),
  number           int  generated always as identity unique,
  from_location_id uuid not null references locations(id),
  to_location_id   uuid not null references locations(id),
  created_by       uuid references auth.users(id) on delete set null,
  created_by_email text,
  created_at       timestamptz not null default now(),
  constraint transfer_distinct_locations check (from_location_id <> to_location_id)
);
create index stock_transfers_created_idx on stock_transfers (created_at desc);

create table stock_transfer_lines (
  id          uuid primary key default gen_random_uuid(),
  transfer_id uuid not null references stock_transfers(id),
  variant_id  uuid not null references product_variants(id),
  quantity    int  not null check (quantity > 0),
  unique (transfer_id, variant_id)
);

create table stock_adjustments (
  id               uuid primary key default gen_random_uuid(),
  number           int  generated always as identity unique,
  location_id      uuid not null references locations(id),
  reason           adjustment_reason not null,
  created_by       uuid references auth.users(id) on delete set null,
  created_by_email text,
  created_at       timestamptz not null default now()
);
create index stock_adjustments_created_idx on stock_adjustments (created_at desc);

create table stock_adjustment_lines (
  id            uuid primary key default gen_random_uuid(),
  adjustment_id uuid not null references stock_adjustments(id),
  variant_id    uuid not null references product_variants(id),
  previous_qty  int  not null check (previous_qty >= 0),
  new_qty       int  not null check (new_qty >= 0),
  unique (adjustment_id, variant_id),
  constraint adjustment_changes_stock check (previous_qty <> new_qty)
);

-- =============================================================================
-- 4. LIBRO DE MOVIMIENTOS
--    reason 'venta' y 'anulacion' quedan reservados para el módulo de ventas.
-- =============================================================================
create table inventory_movements (
  id               bigint generated always as identity primary key,
  variant_id       uuid not null references product_variants(id),
  location_id      uuid not null references locations(id),
  delta            int  not null check (delta <> 0),
  balance_after    int  not null check (balance_after >= 0),
  reason           movement_reason not null,
  reference        text not null,                          -- 'E-12', 'T-3', 'A-7'
  entry_id         uuid references stock_entries(id),
  transfer_id      uuid references stock_transfers(id),
  adjustment_id    uuid references stock_adjustments(id),
  created_by       uuid references auth.users(id) on delete set null,
  created_by_email text,
  created_at       timestamptz not null default now()
);
create index inventory_movements_created_idx  on inventory_movements (created_at desc);
create index inventory_movements_variant_idx  on inventory_movements (variant_id, created_at desc);
create index inventory_movements_location_idx on inventory_movements (location_id, created_at desc);

-- =============================================================================
-- 5. DISPONIBILIDAD EN LA WEB
-- =============================================================================
create or replace function refresh_product_availability(p_product_id uuid) returns void
language plpgsql set search_path = public
as $$
declare
  v_in_stock boolean;
begin
  select exists (
    select 1
    from stock_levels s
    join product_variants v on v.id = s.variant_id
    where v.product_id = p_product_id and s.quantity > 0
  ) into v_in_stock;

  update products p
     set availability = case
           when v_in_stock then 'disponible'::availability
           when p.availability = 'proximamente' then p.availability
           else 'agotado'::availability
         end
   where p.id = p_product_id
     and p.availability is distinct from case
           when v_in_stock then 'disponible'::availability
           when p.availability = 'proximamente' then p.availability
           else 'agotado'::availability
         end;
end;
$$;

create or replace function stock_levels_sync_availability() returns trigger
language plpgsql set search_path = public
as $$
begin
  perform refresh_product_availability(
    (select product_id from product_variants where id = new.variant_id)
  );
  return null;
end;
$$;

-- Solo cuando la existencia de una ubicación cruza el 0.
create trigger trg_stock_insert_availability
  after insert on stock_levels
  for each row when (new.quantity > 0)
  execute function stock_levels_sync_availability();

create trigger trg_stock_update_availability
  after update of quantity on stock_levels
  for each row when ((old.quantity = 0) is distinct from (new.quantity = 0))
  execute function stock_levels_sync_availability();

-- =============================================================================
-- 6. UNA UBICACIÓN CON STOCK NO SE DESACTIVA
-- =============================================================================
create or replace function locations_guard_deactivation() returns trigger
language plpgsql set search_path = public
as $$
declare
  v_units int;
begin
  if old.is_active and not new.is_active then
    select coalesce(sum(quantity), 0) into v_units from stock_levels where location_id = new.id;
    if v_units > 0 then
      raise exception 'La ubicación «%» todavía tiene % unidades. Transfiérelas o ajústalas antes de desactivarla.',
        new.name, v_units;
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_locations_guard_deactivation before update of is_active on locations
  for each row execute function locations_guard_deactivation();

-- =============================================================================
-- 7. FUNCIONES INTERNAS (no se exponen por la API)
-- =============================================================================
create or replace function inventory_assert_admin() returns void
language plpgsql stable set search_path = public
as $$
begin
  if not coalesce(is_admin(), false) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
end;
$$;

create or replace function inventory_location_name(p_location_id uuid) returns text
language plpgsql stable set search_path = public
as $$
declare
  v_loc locations;
begin
  select * into v_loc from locations where id = p_location_id;
  if not found then
    raise exception 'La ubicación no existe.';
  end if;
  if not v_loc.is_active then
    raise exception 'La ubicación «%» está desactivada.', v_loc.name;
  end if;
  return v_loc.name;
end;
$$;

-- Valida que p_lines sea una lista no vacía de variantes existentes y sin
-- repetir. Devuelve los ids ordenados (orden fijo de bloqueo = sin deadlocks).
create or replace function inventory_line_variants(p_lines jsonb) returns uuid[]
language plpgsql stable set search_path = public
as $$
declare
  v_ids     uuid[];
  v_missing uuid;
begin
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Agrega al menos un producto.';
  end if;

  select array_agg(l.variant_id order by l.variant_id)
    into v_ids
    from jsonb_to_recordset(p_lines) as l(variant_id uuid);

  if array_position(v_ids, null) is not null then
    raise exception 'Hay una línea sin producto.';
  end if;
  if cardinality(v_ids) <> (select count(distinct x) from unnest(v_ids) as x) then
    raise exception 'Un producto aparece en más de una línea.';
  end if;

  select x into v_missing
    from unnest(v_ids) as x
   where not exists (select 1 from product_variants v where v.id = x)
   limit 1;
  if v_missing is not null then
    raise exception 'El producto % no existe.', v_missing;
  end if;

  return v_ids;
end;
$$;

-- Crea las filas que falten y las bloquea siempre en el mismo orden.
create or replace function inventory_lock_rows(p_variants uuid[], p_locations uuid[]) returns void
language plpgsql set search_path = public
as $$
begin
  insert into stock_levels (variant_id, location_id)
  select v, l from unnest(p_variants) as v cross join unnest(p_locations) as l
  on conflict do nothing;

  perform 1
     from stock_levels
    where variant_id = any (p_variants) and location_id = any (p_locations)
    order by variant_id, location_id
      for update;
end;
$$;

-- Aplica un cambio de stock y lo anota en el libro. Devuelve el saldo nuevo.
create or replace function inventory_apply(
  p_variant_id    uuid,
  p_location_id   uuid,
  p_delta         int,
  p_reason        movement_reason,
  p_reference     text,
  p_entry_id      uuid default null,
  p_transfer_id   uuid default null,
  p_adjustment_id uuid default null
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
    entry_id, transfer_id, adjustment_id, created_by, created_by_email
  ) values (
    p_variant_id, p_location_id, p_delta, v_new, p_reason, p_reference,
    p_entry_id, p_transfer_id, p_adjustment_id, auth.uid(), auth.jwt() ->> 'email'
  );

  return v_new;
end;
$$;

-- =============================================================================
-- 8. OPERACIONES (las llama el panel con supabase.rpc)
--    security definer: escriben en tablas que el panel solo puede leer.
--    Cada una valida que quien llama sea administrador.
-- =============================================================================

-- Entrada de mercancía.
-- p_lines: [{ "variant_id": uuid, "quantity": int, "unit_cost": numeric }]
-- unit_cost va en la moneda indicada; si es 'ves' se convierte con p_exchange_rate_ves.
create or replace function inventory_register_entry(
  p_location_id       uuid,
  p_lines             jsonb,
  p_supplier          text    default null,
  p_cost_currency     text    default 'usd',
  p_exchange_rate_ves numeric default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_variants uuid[];
  v_entry    stock_entries;
  v_line     record;
  v_cost     numeric;
  v_total    int;
  v_avg      numeric;
begin
  perform inventory_assert_admin();
  perform inventory_location_name(p_location_id);
  v_variants := inventory_line_variants(p_lines);

  if p_cost_currency is null or p_cost_currency not in ('usd', 'ves') then
    raise exception 'La moneda del costo debe ser usd o ves.';
  end if;
  if p_cost_currency = 'ves' and not coalesce(p_exchange_rate_ves > 0, false) then
    raise exception 'Indica la tasa para convertir el costo a USD.';
  end if;

  for v_line in
    select * from jsonb_to_recordset(p_lines) as l(variant_id uuid, quantity int, unit_cost numeric)
  loop
    if v_line.quantity is null or v_line.quantity <= 0 then
      raise exception 'Las cantidades deben ser mayores que 0.';
    end if;
    if v_line.unit_cost is null or v_line.unit_cost < 0 then
      raise exception 'Hay un costo vacío o negativo.';
    end if;
  end loop;

  insert into stock_entries (location_id, supplier, cost_currency, exchange_rate_ves, created_by, created_by_email)
  values (
    p_location_id,
    nullif(btrim(p_supplier), ''),
    p_cost_currency,
    case when p_cost_currency = 'ves' then p_exchange_rate_ves end,
    auth.uid(),
    auth.jwt() ->> 'email'
  )
  returning * into v_entry;

  perform inventory_lock_rows(v_variants, array[p_location_id]);

  insert into variant_costs (variant_id) select unnest(v_variants) on conflict do nothing;
  perform 1 from variant_costs where variant_id = any (v_variants) order by variant_id for update;

  for v_line in
    select * from jsonb_to_recordset(p_lines) as l(variant_id uuid, quantity int, unit_cost numeric)
    order by variant_id
  loop
    v_cost := round(
      case when p_cost_currency = 'ves' then v_line.unit_cost / p_exchange_rate_ves else v_line.unit_cost end,
      4
    );

    select coalesce(sum(quantity), 0) into v_total from stock_levels where variant_id = v_line.variant_id;
    select avg_cost_usd into v_avg from variant_costs where variant_id = v_line.variant_id;

    update variant_costs
       set avg_cost_usd = round((v_total * v_avg + v_line.quantity * v_cost) / (v_total + v_line.quantity), 4),
           updated_at   = now()
     where variant_id = v_line.variant_id;

    insert into stock_entry_lines (entry_id, variant_id, quantity, unit_cost_usd)
    values (v_entry.id, v_line.variant_id, v_line.quantity, v_cost);

    perform inventory_apply(v_line.variant_id, p_location_id, v_line.quantity, 'entrada',
                            'E-' || v_entry.number, p_entry_id => v_entry.id);
  end loop;

  return jsonb_build_object('id', v_entry.id, 'number', v_entry.number);
end;
$$;

-- Transferencia entre ubicaciones.
-- p_lines: [{ "variant_id": uuid, "quantity": int }]
create or replace function inventory_register_transfer(
  p_from_location_id uuid,
  p_to_location_id   uuid,
  p_lines            jsonb
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_variants uuid[];
  v_transfer stock_transfers;
  v_line     record;
  v_ref      text;
begin
  perform inventory_assert_admin();
  perform inventory_location_name(p_from_location_id);
  perform inventory_location_name(p_to_location_id);
  if p_from_location_id = p_to_location_id then
    raise exception 'El origen y el destino deben ser distintos.';
  end if;
  v_variants := inventory_line_variants(p_lines);

  for v_line in select * from jsonb_to_recordset(p_lines) as l(variant_id uuid, quantity int) loop
    if v_line.quantity is null or v_line.quantity <= 0 then
      raise exception 'Las cantidades deben ser mayores que 0.';
    end if;
  end loop;

  insert into stock_transfers (from_location_id, to_location_id, created_by, created_by_email)
  values (p_from_location_id, p_to_location_id, auth.uid(), auth.jwt() ->> 'email')
  returning * into v_transfer;

  v_ref := 'T-' || v_transfer.number;
  perform inventory_lock_rows(v_variants, array[p_from_location_id, p_to_location_id]);

  for v_line in
    select * from jsonb_to_recordset(p_lines) as l(variant_id uuid, quantity int)
    order by variant_id
  loop
    insert into stock_transfer_lines (transfer_id, variant_id, quantity)
    values (v_transfer.id, v_line.variant_id, v_line.quantity);

    perform inventory_apply(v_line.variant_id, p_from_location_id, -v_line.quantity, 'transferencia',
                            v_ref, p_transfer_id => v_transfer.id);
    perform inventory_apply(v_line.variant_id, p_to_location_id, v_line.quantity, 'transferencia',
                            v_ref, p_transfer_id => v_transfer.id);
  end loop;

  return jsonb_build_object('id', v_transfer.id, 'number', v_transfer.number);
end;
$$;

-- Ajuste por conteo físico, merma o pérdida. También sirve para la carga inicial.
-- p_lines: [{ "variant_id": uuid, "counted": int }]  (cantidad contada, no la diferencia)
-- Las líneas cuya cantidad contada ya coincide con el sistema se ignoran.
create or replace function inventory_register_adjustment(
  p_location_id uuid,
  p_reason      text,
  p_lines       jsonb
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_variants   uuid[];
  v_reason     adjustment_reason;
  v_adjustment stock_adjustments;
  v_line       record;
  v_previous   int;
  v_changed    int := 0;
begin
  perform inventory_assert_admin();
  perform inventory_location_name(p_location_id);
  v_variants := inventory_line_variants(p_lines);

  if p_reason is null or p_reason not in (select unnest(enum_range(null::adjustment_reason))::text) then
    raise exception 'Motivo de ajuste inválido.';
  end if;
  v_reason := p_reason::adjustment_reason;

  for v_line in select * from jsonb_to_recordset(p_lines) as l(variant_id uuid, counted int) loop
    if v_line.counted is null or v_line.counted < 0 then
      raise exception 'La cantidad contada debe ser un entero mayor o igual a 0.';
    end if;
  end loop;

  insert into stock_adjustments (location_id, reason, created_by, created_by_email)
  values (p_location_id, v_reason, auth.uid(), auth.jwt() ->> 'email')
  returning * into v_adjustment;

  perform inventory_lock_rows(v_variants, array[p_location_id]);

  for v_line in
    select * from jsonb_to_recordset(p_lines) as l(variant_id uuid, counted int)
    order by variant_id
  loop
    select quantity into v_previous
      from stock_levels
     where variant_id = v_line.variant_id and location_id = p_location_id;

    continue when v_previous = v_line.counted;

    insert into stock_adjustment_lines (adjustment_id, variant_id, previous_qty, new_qty)
    values (v_adjustment.id, v_line.variant_id, v_previous, v_line.counted);

    perform inventory_apply(v_line.variant_id, p_location_id, v_line.counted - v_previous, 'ajuste',
                            'A-' || v_adjustment.number, p_adjustment_id => v_adjustment.id);
    v_changed := v_changed + 1;
  end loop;

  if v_changed = 0 then
    raise exception 'Las cantidades contadas coinciden con el sistema: no hay nada que ajustar.';
  end if;

  return jsonb_build_object('id', v_adjustment.id, 'number', v_adjustment.number, 'lines', v_changed);
end;
$$;

-- Recalcula la disponibilidad de todos los productos con inventario.
-- Útil después de la carga inicial o si alguien la cambió a mano.
create or replace function inventory_refresh_availability() returns int
language plpgsql security definer set search_path = public
as $$
declare
  v_product uuid;
  v_count   int := 0;
begin
  perform inventory_assert_admin();
  for v_product in
    select distinct v.product_id
      from stock_levels s
      join product_variants v on v.id = s.variant_id
  loop
    perform refresh_product_availability(v_product);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- =============================================================================
-- 9. PERMISOS
--    Visitantes: nada. Administradores: leen todo y gestionan ubicaciones.
--    Existencias, costos, documentos y movimientos solo cambian con las
--    funciones de la sección 8.
-- =============================================================================
alter table locations              enable row level security;
alter table stock_levels           enable row level security;
alter table variant_costs          enable row level security;
alter table stock_entries          enable row level security;
alter table stock_entry_lines      enable row level security;
alter table stock_transfers        enable row level security;
alter table stock_transfer_lines   enable row level security;
alter table stock_adjustments      enable row level security;
alter table stock_adjustment_lines enable row level security;
alter table inventory_movements    enable row level security;

revoke all on
  locations, stock_levels, variant_costs,
  stock_entries, stock_entry_lines, stock_transfers, stock_transfer_lines,
  stock_adjustments, stock_adjustment_lines, inventory_movements
from anon, authenticated;

grant select on
  locations, stock_levels, variant_costs,
  stock_entries, stock_entry_lines, stock_transfers, stock_transfer_lines,
  stock_adjustments, stock_adjustment_lines, inventory_movements
to authenticated;

grant insert, update on locations to authenticated;

create policy "admin gestiona ubicaciones" on locations
  for all to authenticated using ((select is_admin())) with check ((select is_admin()));

create policy "admin lee existencias"   on stock_levels           for select to authenticated using ((select is_admin()));
create policy "admin lee costos"        on variant_costs          for select to authenticated using ((select is_admin()));
create policy "admin lee entradas"      on stock_entries          for select to authenticated using ((select is_admin()));
create policy "admin lee lineas de entradas"
                                        on stock_entry_lines      for select to authenticated using ((select is_admin()));
create policy "admin lee transferencias" on stock_transfers       for select to authenticated using ((select is_admin()));
create policy "admin lee lineas de transferencias"
                                        on stock_transfer_lines   for select to authenticated using ((select is_admin()));
create policy "admin lee ajustes"       on stock_adjustments      for select to authenticated using ((select is_admin()));
create policy "admin lee lineas de ajustes"
                                        on stock_adjustment_lines for select to authenticated using ((select is_admin()));
create policy "admin lee movimientos"   on inventory_movements    for select to authenticated using ((select is_admin()));

-- Funciones internas: nadie las llama por la API.
revoke execute on function
  refresh_product_availability(uuid),
  stock_levels_sync_availability(),
  locations_guard_deactivation(),
  inventory_assert_admin(),
  inventory_location_name(uuid),
  inventory_line_variants(jsonb),
  inventory_lock_rows(uuid[], uuid[]),
  inventory_apply(uuid, uuid, int, movement_reason, text, uuid, uuid, uuid)
from public, anon, authenticated;

-- Operaciones: solo usuarios con sesión (y dentro se exige ser administrador).
revoke execute on function
  inventory_register_entry(uuid, jsonb, text, text, numeric),
  inventory_register_transfer(uuid, uuid, jsonb),
  inventory_register_adjustment(uuid, text, jsonb),
  inventory_refresh_availability()
from public, anon;

grant execute on function
  inventory_register_entry(uuid, jsonb, text, text, numeric),
  inventory_register_transfer(uuid, uuid, jsonb),
  inventory_register_adjustment(uuid, text, jsonb),
  inventory_refresh_availability()
to authenticated;

-- =============================================================================
-- 10. PRIMEROS PASOS (desde el panel, después de ejecutar este archivo)
--    a) Configuración > Ubicaciones: crea tus tiendas y almacenes.
--    b) Inventario > Ajustes, motivo «Conteo físico»: carga lo que hay en cada
--       ubicación. Desde ese momento la web muestra la disponibilidad real.
-- =============================================================================
