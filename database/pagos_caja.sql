-- =============================================================================
-- OMRI · PAGOS MIXTOS y CAJA
--
-- EJECUTAR DESPUÉS de descuentos.sql (SQL Editor de Supabase).
--
-- Pagos:
--   * payment_methods: formas de pago (Efectivo $, Pago móvil …). Cada una tiene
--     moneda (usd / ves). Las de efectivo se cuentan al cerrar la caja.
--   * Una venta se cobra con una o varias formas de pago (sale_payments).
--     Los montos en Bs se convierten con la tasa congelada de la venta.
--   * Si el cliente entrega de más, el vuelto se registra en la forma de pago
--     que se elija (fila 'vuelto').
--   * Lo cobrado − el vuelto debe ser igual al total (± 1 centavo).
--
-- Caja (una por ubicación):
--   * Para vender hay que tener la caja de la ubicación abierta.
--   * Abrir: fondo inicial por forma de pago en efectivo.
--   * Durante el turno: ingresos y retiros de efectivo con motivo.
--   * Cerrar: se cuenta cada forma de pago. Esperado =
--       fondo + cobros − vueltos + ingresos − retiros   (ventas no anuladas)
--     Conteo a ciegas: el vendedor no ve el esperado del efectivo ni las
--     diferencias; el admin sí.
--   * Una venta de una caja ya cerrada no se puede anular.
-- =============================================================================

-- =============================================================================
-- 1. FORMAS DE PAGO
-- =============================================================================
create table payment_methods (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null check (btrim(name) <> ''),
  currency           text not null check (currency in ('usd', 'ves')),
  is_cash            boolean not null default false,
  requires_reference boolean not null default false,
  sort_order         int     not null default 0,
  is_active          boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create unique index payment_methods_name_uq on payment_methods (lower(btrim(name)));

create trigger trg_payment_methods_updated before update on payment_methods
  for each row execute function set_updated_at();

insert into payment_methods (name, currency, is_cash, requires_reference, sort_order) values
  ('Efectivo $',      'usd', true,  false, 1),
  ('Efectivo Bs',     'ves', true,  false, 2),
  ('Pago móvil',      'ves', false, true,  3),
  ('Punto de venta',  'ves', false, false, 4),
  ('Transferencia',   'ves', false, true,  5),
  ('Zelle',           'usd', false, true,  6);

-- =============================================================================
-- 2. CAJA
-- =============================================================================
create type cash_session_status as enum ('abierta', 'cerrada');
create type cash_movement_kind  as enum ('ingreso', 'retiro');

create table cash_sessions (
  id              uuid primary key default gen_random_uuid(),
  number          int  generated always as identity unique,
  location_id     uuid not null references locations(id),
  status          cash_session_status not null default 'abierta',
  opened_by       uuid references auth.users(id) on delete set null,
  opened_by_email text,
  opened_at       timestamptz not null default now(),
  closed_by       uuid references auth.users(id) on delete set null,
  closed_by_email text,
  closed_at       timestamptz,
  notes           text,
  constraint cash_session_close_complete check ((status = 'cerrada') = (closed_at is not null))
);
create unique index cash_sessions_one_open on cash_sessions (location_id) where status = 'abierta';
create index cash_sessions_opened_idx on cash_sessions (opened_at desc);

-- Fondo inicial por forma de pago en efectivo.
create table cash_session_openings (
  session_id uuid not null references cash_sessions(id),
  method_id  uuid not null references payment_methods(id),
  amount     numeric(14,2) not null check (amount >= 0),
  primary key (session_id, method_id)
);

create table cash_movements (
  id               uuid primary key default gen_random_uuid(),
  session_id       uuid not null references cash_sessions(id),
  method_id        uuid not null references payment_methods(id),
  kind             cash_movement_kind not null,
  amount           numeric(14,2) not null check (amount > 0),
  reason           text not null check (btrim(reason) <> ''),
  created_by       uuid references auth.users(id) on delete set null,
  created_by_email text,
  created_at       timestamptz not null default now()
);
create index cash_movements_session_idx on cash_movements (session_id);

-- Resultado del cierre (esperado vs contado). Solo lo lee el admin.
create table cash_session_counts (
  session_id uuid not null references cash_sessions(id),
  method_id  uuid not null references payment_methods(id),
  expected   numeric(14,2) not null,
  counted    numeric(14,2) not null check (counted >= 0),
  primary key (session_id, method_id)
);

-- =============================================================================
-- 3. PAGOS DE LA VENTA
-- =============================================================================
alter table sales add column cash_session_id uuid references cash_sessions(id);
create index sales_cash_session_idx on sales (cash_session_id);

create table sale_payments (
  id         uuid primary key default gen_random_uuid(),
  sale_id    uuid not null references sales(id),
  method_id  uuid not null references payment_methods(id),
  kind       text not null default 'pago' check (kind in ('pago', 'vuelto')),
  currency   text not null check (currency in ('usd', 'ves')),
  amount     numeric(14,2) not null check (amount > 0),   -- en la moneda de la forma de pago
  amount_usd numeric(12,4) not null check (amount_usd > 0),
  reference  text
);
create index sale_payments_sale_idx on sale_payments (sale_id);

-- =============================================================================
-- 4. FUNCIONES INTERNAS
-- =============================================================================
create or replace function my_location_id() returns uuid
language sql stable security definer set search_path = public
as $$
  select (current_staff()).location_id;
$$;

-- El admin opera cualquier ubicación; el vendedor, solo la suya.
create or replace function cash_assert_location(p_location_id uuid) returns staff
language plpgsql stable set search_path = public
as $$
declare
  v_me staff;
begin
  v_me := current_staff();
  if v_me.user_id is null or (v_me.role = 'vendedor' and v_me.location_id is distinct from p_location_id) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return v_me;
end;
$$;

-- Caja abierta de una sesión, bloqueada para el resto de la transacción.
create or replace function cash_open_session(p_session_id uuid) returns cash_sessions
language plpgsql set search_path = public
as $$
declare
  v_session cash_sessions;
begin
  select * into v_session from cash_sessions where id = p_session_id for update;
  if not found then
    raise exception 'La caja no existe.';
  end if;
  if v_session.status <> 'abierta' then
    raise exception 'La caja #% ya está cerrada.', v_session.number;
  end if;
  perform cash_assert_location(v_session.location_id);
  return v_session;
end;
$$;

-- Esperado por forma de pago (en su moneda).
create or replace function cash_expected(p_session_id uuid)
returns table (method_id uuid, opening numeric, sales_in numeric, change_out numeric,
               movements_in numeric, movements_out numeric, expected numeric)
language sql stable set search_path = public
as $$
  with o as (
    select method_id, amount from cash_session_openings where session_id = p_session_id
  ), p as (
    select sp.method_id,
           sum(sp.amount) filter (where sp.kind = 'pago')   as sales_in,
           sum(sp.amount) filter (where sp.kind = 'vuelto') as change_out
      from sale_payments sp
      join sales s on s.id = sp.sale_id
     where s.cash_session_id = p_session_id and s.status = 'confirmada'
     group by sp.method_id
  ), m as (
    select method_id,
           sum(amount) filter (where kind = 'ingreso') as movements_in,
           sum(amount) filter (where kind = 'retiro')  as movements_out
      from cash_movements where session_id = p_session_id
     group by method_id
  ), ids as (
    select method_id from o union select method_id from p union select method_id from m
  )
  select ids.method_id,
         coalesce(o.amount, 0), coalesce(p.sales_in, 0), coalesce(p.change_out, 0),
         coalesce(m.movements_in, 0), coalesce(m.movements_out, 0),
         coalesce(o.amount, 0) + coalesce(p.sales_in, 0) - coalesce(p.change_out, 0)
           + coalesce(m.movements_in, 0) - coalesce(m.movements_out, 0)
    from ids
    left join o using (method_id)
    left join p using (method_id)
    left join m using (method_id);
$$;

-- No se puede sacar de la caja más efectivo del que hay (vuelto o retiro).
-- Se llama después de registrar la salida. El mensaje no revela el saldo.
create or replace function cash_assert_available(p_session_id uuid, p_method_id uuid) returns void
language plpgsql stable set search_path = public
as $$
begin
  if exists (select 1 from payment_methods where id = p_method_id and is_cash)
     and (select expected from cash_expected(p_session_id) where method_id = p_method_id) < 0 then
    raise exception 'No hay suficiente efectivo en «%» para esa salida.',
      (select name from payment_methods where id = p_method_id);
  end if;
end;
$$;

-- =============================================================================
-- 5. OPERACIONES DE CAJA
-- =============================================================================

-- Abrir caja. p_opening: [{ "method_id": uuid, "amount": numeric }] (solo efectivo)
create or replace function cash_open(p_location_id uuid, p_opening jsonb default '[]') returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_me      staff;
  v_session cash_sessions;
  v_line    record;
begin
  v_me := current_staff();
  if v_me.role = 'vendedor' then
    p_location_id := v_me.location_id;
  end if;
  perform cash_assert_location(p_location_id);
  perform inventory_location_name(p_location_id);

  begin
    insert into cash_sessions (location_id, opened_by, opened_by_email)
    values (p_location_id, auth.uid(), auth.jwt() ->> 'email')
    returning * into v_session;
  exception when unique_violation then
    raise exception 'La caja de % ya está abierta.', (select name from locations where id = p_location_id);
  end;

  for v_line in
    select * from jsonb_to_recordset(coalesce(p_opening, '[]')) as l(method_id uuid, amount numeric)
  loop
    continue when coalesce(v_line.amount, 0) = 0;
    if v_line.amount < 0 then
      raise exception 'El fondo no puede ser negativo.';
    end if;
    if not exists (select 1 from payment_methods where id = v_line.method_id and is_cash and is_active) then
      raise exception 'El fondo solo se registra en formas de pago en efectivo.';
    end if;
    insert into cash_session_openings (session_id, method_id, amount)
    values (v_session.id, v_line.method_id, round(v_line.amount, 2));
  end loop;

  return jsonb_build_object('id', v_session.id, 'number', v_session.number);
end;
$$;

-- Ingreso o retiro de efectivo durante el turno.
create or replace function cash_register_movement(
  p_session_id uuid,
  p_method_id  uuid,
  p_kind       text,
  p_amount     numeric,
  p_reason     text
) returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform cash_open_session(p_session_id);
  if p_kind is null or p_kind not in ('ingreso', 'retiro') then
    raise exception 'Tipo de movimiento inválido.';
  end if;
  if coalesce(p_amount, 0) <= 0 then
    raise exception 'El monto debe ser mayor que 0.';
  end if;
  if nullif(btrim(p_reason), '') is null then
    raise exception 'Indica el motivo del movimiento.';
  end if;
  if not exists (select 1 from payment_methods where id = p_method_id and is_cash) then
    raise exception 'Los ingresos y retiros solo se registran en efectivo.';
  end if;

  insert into cash_movements (session_id, method_id, kind, amount, reason, created_by, created_by_email)
  values (p_session_id, p_method_id, p_kind::cash_movement_kind, round(p_amount, 2), btrim(p_reason),
          auth.uid(), auth.jwt() ->> 'email');

  if p_kind = 'retiro' then
    perform cash_assert_available(p_session_id, p_method_id);
  end if;
end;
$$;

-- Resumen de una caja por forma de pago. Al vendedor no se le devuelve el
-- esperado del efectivo (conteo a ciegas).
create or replace function cash_session_summary(p_session_id uuid) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_me      staff;
  v_session cash_sessions;
  v_blind   boolean;
begin
  select * into v_session from cash_sessions where id = p_session_id;
  if not found then
    raise exception 'La caja no existe.';
  end if;
  v_me := cash_assert_location(v_session.location_id);
  v_blind := v_me.role <> 'admin';

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'method_id',     pm.id,
             'opening',       e.opening,
             'sales_in',      case when v_blind and pm.is_cash then null else coalesce(e.sales_in, 0) end,
             'change_out',    case when v_blind and pm.is_cash then null else coalesce(e.change_out, 0) end,
             'movements_in',  coalesce(e.movements_in, 0),
             'movements_out', coalesce(e.movements_out, 0),
             'expected',      case when v_blind and pm.is_cash then null else coalesce(e.expected, 0) end,
             'counted',       case when v_blind then null else c.counted end,
             'closed_expected', case when v_blind then null else c.expected end
           ) order by pm.sort_order, pm.name)
      from payment_methods pm
      left join cash_expected(p_session_id) e on e.method_id = pm.id
      left join cash_session_counts c on c.session_id = p_session_id and c.method_id = pm.id
     where pm.is_active or e.method_id is not null or c.method_id is not null
  ), '[]'::jsonb);
end;
$$;

-- Cerrar caja. p_counts: [{ "method_id": uuid, "counted": numeric }]
-- Hay que contar toda forma de pago con movimiento o fondo.
create or replace function cash_close(p_session_id uuid, p_counts jsonb, p_notes text default null) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_session cash_sessions;
  v_row     record;
  v_counted numeric;
begin
  v_session := cash_open_session(p_session_id);

  for v_row in
    select pm.id, pm.name, coalesce(e.expected, 0) as expected,
           (select (c ->> 'counted')::numeric
              from jsonb_array_elements(coalesce(p_counts, '[]')) c
             where (c ->> 'method_id')::uuid = pm.id
             limit 1) as counted
      from payment_methods pm
      left join cash_expected(p_session_id) e on e.method_id = pm.id
     where e.method_id is not null
        or exists (select 1 from jsonb_array_elements(coalesce(p_counts, '[]')) c
                    where (c ->> 'method_id')::uuid = pm.id)
  loop
    v_counted := v_row.counted;
    if v_counted is null then
      raise exception 'Falta indicar cuánto hay en «%».', v_row.name;
    end if;
    if v_counted < 0 then
      raise exception 'El conteo de «%» no puede ser negativo.', v_row.name;
    end if;
    insert into cash_session_counts (session_id, method_id, expected, counted)
    values (p_session_id, v_row.id, v_row.expected, round(v_counted, 2));
  end loop;

  update cash_sessions
     set status          = 'cerrada',
         closed_at       = now(),
         closed_by       = auth.uid(),
         closed_by_email = auth.jwt() ->> 'email',
         notes           = nullif(btrim(p_notes), '')
   where id = p_session_id;

  return jsonb_build_object('id', v_session.id, 'number', v_session.number);
end;
$$;

-- =============================================================================
-- 6. VENTAS: caja abierta + pagos
-- p_payments: [{ "method_id": uuid, "amount": numeric, "reference": text }]
-- p_change_method_id: forma de pago del vuelto si se cobró de más.
-- =============================================================================
drop function sales_register(jsonb, text, uuid, uuid, jsonb);

create function sales_register(
  p_lines            jsonb,
  p_channel          text  default 'tienda',
  p_seller_id        uuid  default null,
  p_location_id      uuid  default null,
  p_discount         jsonb default null,
  p_payments         jsonb default '[]',
  p_change_method_id uuid  default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_me        staff;
  v_seller    staff;
  v_location  uuid;
  v_session   uuid;
  v_channel   sale_channel;
  v_rate      numeric;
  v_cap       numeric;
  v_variants  uuid[];
  v_sale      sales;
  v_line      record;
  v_pay       record;
  v_method    payment_methods;
  v_list      numeric;
  v_gross     numeric;
  v_line_disc numeric;
  v_line_id   uuid;
  v_gross_sum numeric := 0;
  v_line_sum  numeric := 0;
  v_subtotal  numeric := 0;
  v_discount  numeric;
  v_total     numeric;
  v_lines     int := 0;
  v_usd       numeric;
  v_received  numeric := 0;
  v_over      numeric;
  v_change    numeric;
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

  select id into v_session from cash_sessions where location_id = v_location and status = 'abierta' for share;
  if v_session is null then
    raise exception 'La caja de % está cerrada. Ábrela para vender.', (select name from locations where id = v_location);
  end if;

  if p_channel is null or p_channel not in (select unnest(enum_range(null::sale_channel))::text) then
    raise exception 'Canal de venta inválido.';
  end if;
  v_channel := p_channel::sale_channel;

  select rate_ves into v_rate from exchange_rates order by effective_at desc limit 1;
  if v_rate is null then
    raise exception 'Registra la tasa de cambio del día antes de vender.';
  end if;

  if v_me.role = 'vendedor' then
    select seller_max_discount_pct into v_cap from erp_settings;
    v_cap := coalesce(v_cap, 0);
  end if;

  v_variants := inventory_line_variants(p_lines);

  for v_line in select * from jsonb_to_recordset(p_lines) as l(variant_id uuid, quantity int) loop
    if v_line.quantity is null or v_line.quantity <= 0 then
      raise exception 'Las cantidades deben ser mayores que 0.';
    end if;
  end loop;

  insert into sales (location_id, channel, seller_id, cash_session_id, exchange_rate_ves,
                     subtotal_usd, total_usd, total_ves, created_by, created_by_email)
  values (v_location, v_channel, v_seller.user_id, v_session, v_rate, 0, 0, 0, auth.uid(), auth.jwt() ->> 'email')
  returning * into v_sale;

  perform inventory_lock_rows(v_variants, array[v_location]);

  for v_line in
    select * from jsonb_to_recordset(p_lines)
             as l(variant_id uuid, quantity int, discount_type text, discount_value numeric)
    order by variant_id
  loop
    select p.price_usd into v_list
      from product_variants v
      join products p on p.id = v.product_id
     where v.id = v_line.variant_id;

    if coalesce(v_list, 0) <= 0 then
      raise exception 'El producto % no tiene precio.', (select sku from product_variants where id = v_line.variant_id);
    end if;

    v_gross     := v_list * v_line.quantity;
    v_line_disc := sales_discount_amount(v_gross, v_line.discount_type, v_line.discount_value);

    if v_cap is not null and v_line_disc > round(v_gross * v_cap / 100, 2) then
      raise exception 'El descuento de % supera tu máximo del % %%.',
        (select sku from product_variants where id = v_line.variant_id), trim_scale(v_cap);
    end if;

    insert into sale_lines (sale_id, variant_id, quantity, list_price_usd, unit_price_usd, discount_usd)
    values (v_sale.id, v_line.variant_id, v_line.quantity, v_list, v_list, v_line_disc)
    returning id into v_line_id;

    insert into sale_line_costs (sale_line_id, unit_cost_usd)
    values (v_line_id, coalesce((select avg_cost_usd from variant_costs where variant_id = v_line.variant_id), 0));

    perform inventory_apply(v_line.variant_id, v_location, -v_line.quantity, 'venta',
                            'V-' || v_sale.number, p_sale_id => v_sale.id);

    v_gross_sum := v_gross_sum + v_gross;
    v_line_sum  := v_line_sum + v_line_disc;
    v_lines     := v_lines + 1;
  end loop;

  v_subtotal := v_gross_sum - v_line_sum;
  v_discount := sales_discount_amount(v_subtotal, p_discount ->> 'type', (p_discount ->> 'value')::numeric);
  v_total    := v_subtotal - v_discount;

  if v_cap is not null and v_line_sum + v_discount > v_gross_sum * v_cap / 100 + 0.005 * (v_lines + 1) then
    raise exception 'El descuento total de la venta supera tu máximo del % %%.', trim_scale(v_cap);
  end if;

  -- Pagos
  for v_pay in
    select * from jsonb_to_recordset(coalesce(p_payments, '[]')) as l(method_id uuid, amount numeric, reference text)
  loop
    select * into v_method from payment_methods where id = v_pay.method_id and is_active;
    if not found then
      raise exception 'Forma de pago inválida o desactivada.';
    end if;
    if coalesce(round(v_pay.amount, 2), 0) <= 0 then
      raise exception 'El monto de «%» debe ser mayor que 0.', v_method.name;
    end if;
    if v_method.requires_reference and nullif(btrim(v_pay.reference), '') is null then
      raise exception 'Indica la referencia de «%».', v_method.name;
    end if;

    v_usd := case when v_method.currency = 'ves' then round(v_pay.amount, 2) / v_rate else round(v_pay.amount, 2) end;
    insert into sale_payments (sale_id, method_id, kind, currency, amount, amount_usd, reference)
    values (v_sale.id, v_method.id, 'pago', v_method.currency, round(v_pay.amount, 2), round(v_usd, 4),
            nullif(btrim(v_pay.reference), ''));
    v_received := v_received + v_usd;
  end loop;

  if v_received < v_total - 0.01 then
    raise exception 'Falta cobrar $% (Bs. %).', round(v_total - v_received, 2), round((v_total - v_received) * v_rate, 2);
  end if;

  v_over := v_received - v_total;
  if v_over > 0.01 then
    select * into v_method from payment_methods where id = p_change_method_id and is_active;
    if not found then
      raise exception 'Se cobraron $% de más: elige en qué se entrega el vuelto.', round(v_over, 2);
    end if;
    v_change := round(case when v_method.currency = 'ves' then v_over * v_rate else v_over end, 2);
    insert into sale_payments (sale_id, method_id, kind, currency, amount, amount_usd)
    values (v_sale.id, v_method.id, 'vuelto', v_method.currency, v_change, round(v_over, 4));
  end if;

  update sales
     set subtotal_usd = v_subtotal,
         discount_usd = v_discount,
         total_usd    = v_total,
         total_ves    = round(v_total * v_rate, 2)
   where id = v_sale.id
  returning * into v_sale;

  if v_change is not null then
    perform cash_assert_available(v_session, v_method.id);
  end if;

  return jsonb_build_object(
    'id', v_sale.id, 'number', v_sale.number,
    'total_usd', v_sale.total_usd, 'total_ves', v_sale.total_ves,
    'change', case when v_change is not null
                   then jsonb_build_object('method_id', v_method.id, 'currency', v_method.currency, 'amount', v_change)
              end
  );
end;
$$;

-- Anular: además de lo anterior, la caja de la venta debe seguir abierta.
create or replace function sales_void(p_sale_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_sale     sales;
  v_variants uuid[];
  v_line     record;
  v_closed   int;
begin
  perform inventory_assert_admin();

  select * into v_sale from sales where id = p_sale_id for update;
  if not found then
    raise exception 'La venta no existe.';
  end if;
  if v_sale.status = 'anulada' then
    raise exception 'La venta V-% ya está anulada.', v_sale.number;
  end if;

  select number into v_closed from cash_sessions where id = v_sale.cash_session_id and status = 'cerrada';
  if v_closed is not null then
    raise exception 'La caja #% de esta venta ya se cerró: no se puede anular.', v_closed;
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
-- 7. PERMISOS
-- =============================================================================
alter table payment_methods       enable row level security;
alter table cash_sessions         enable row level security;
alter table cash_session_openings enable row level security;
alter table cash_movements        enable row level security;
alter table cash_session_counts   enable row level security;
alter table sale_payments         enable row level security;

revoke all on payment_methods, cash_sessions, cash_session_openings, cash_movements,
              cash_session_counts, sale_payments
from anon, authenticated;

grant select on payment_methods, cash_sessions, cash_session_openings, cash_movements,
                cash_session_counts, sale_payments
to authenticated;
grant insert, update on payment_methods to authenticated;

create policy "personal lee formas de pago" on payment_methods
  for select to authenticated using ((select is_staff()));
create policy "admin gestiona formas de pago" on payment_methods
  for all to authenticated using ((select is_admin())) with check ((select is_admin()));

create policy "cajas visibles" on cash_sessions
  for select to authenticated
  using ((select is_admin()) or location_id = (select my_location_id()));

-- Las subconsultas pasan por la política de cash_sessions / sales.
create policy "fondos de cajas visibles" on cash_session_openings
  for select to authenticated using (exists (select 1 from cash_sessions s where s.id = session_id));
create policy "movimientos de cajas visibles" on cash_movements
  for select to authenticated using (exists (select 1 from cash_sessions s where s.id = session_id));
create policy "admin lee cierres" on cash_session_counts
  for select to authenticated using ((select is_admin()));
create policy "pagos de las ventas visibles" on sale_payments
  for select to authenticated using (exists (select 1 from sales s where s.id = sale_id));

revoke execute on function
  cash_assert_available(uuid, uuid),
  cash_assert_location(uuid),
  cash_open_session(uuid),
  cash_expected(uuid)
from public, anon, authenticated;

revoke execute on function my_location_id() from public, anon;
grant  execute on function my_location_id() to authenticated;

revoke execute on function
  cash_open(uuid, jsonb),
  cash_register_movement(uuid, uuid, text, numeric, text),
  cash_session_summary(uuid),
  cash_close(uuid, jsonb, text),
  sales_register(jsonb, text, uuid, uuid, jsonb, jsonb, uuid)
from public, anon;

grant execute on function
  cash_open(uuid, jsonb),
  cash_register_movement(uuid, uuid, text, numeric, text),
  cash_session_summary(uuid),
  cash_close(uuid, jsonb, text),
  sales_register(jsonb, text, uuid, uuid, jsonb, jsonb, uuid)
to authenticated;

-- =============================================================================
-- Después de ejecutar:
--   * Configuración › Formas de pago: revisa la lista (puedes renombrar,
--     agregar o desactivar).
--   * Ventas › Caja: abre la caja de cada tienda para empezar a vender.
-- =============================================================================
