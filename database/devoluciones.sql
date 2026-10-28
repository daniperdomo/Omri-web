-- =============================================================================
-- OMRI · DEVOLUCIONES, CAMBIOS y NOTAS DE CRÉDITO
--
-- EJECUTAR DESPUÉS de clientes.sql (SQL Editor de Supabase).
--
-- Devolución (D-1, D-2 …) de una venta, parcial o total:
--   * Cantidad por línea: nunca más de lo vendido menos lo ya devuelto.
--   * Monto: lo que el cliente pagó de verdad por esas unidades
--       (precio − descuento de la línea − parte proporcional del descuento general).
--   * Cada línea vuelve al inventario o no (artículo dañado).
--   * Se hace en la ubicación de la venta y con su caja abierta.
--   * Reintegro:
--       'reintegro' → se devuelve el dinero con una o varias formas de pago;
--                      sale de la caja (cuenta en el esperado del cierre).
--       'credito'   → nota de crédito por el total. Se usa como forma de pago
--                      «Nota de crédito» (referencia D-n) en cualquier venta,
--                      hasta agotar el saldo. Sirve para los cambios.
--   * Quién: admin; vendedores solo si erp_settings.sellers_can_return, y solo
--     ventas de su tienda.
--   * Una venta con devoluciones ya no se puede anular.
-- =============================================================================

alter type movement_reason add value if not exists 'devolucion';

-- -----------------------------------------------------------------------------
-- 1. Ajuste y forma de pago «Nota de crédito»
-- -----------------------------------------------------------------------------
alter table erp_settings add column sellers_can_return boolean not null default false;
grant update (sellers_can_return) on erp_settings to authenticated;

alter table payment_methods add column is_credit boolean not null default false;
create unique index payment_methods_one_credit on payment_methods (is_credit) where is_credit;

insert into payment_methods (name, currency, is_cash, requires_reference, sort_order, is_credit)
values ('Nota de crédito', 'usd', false, true, 99, true);

-- -----------------------------------------------------------------------------
-- 2. Tablas
-- -----------------------------------------------------------------------------
create type return_reason as enum ('defecto', 'cambio', 'no_conforme', 'otro');

create table sale_returns (
  id                 uuid primary key default gen_random_uuid(),
  number             int  generated always as identity unique,
  sale_id            uuid not null references sales(id),
  location_id        uuid not null references locations(id),
  cash_session_id    uuid not null references cash_sessions(id),
  customer_id        uuid references customers(id),
  reason             return_reason not null,
  notes              text,
  total_usd          numeric(12,2) not null check (total_usd >= 0),
  refund_kind        text not null check (refund_kind in ('reintegro', 'credito')),
  credit_balance_usd numeric(12,2) not null default 0 check (credit_balance_usd >= 0),
  created_by         uuid references auth.users(id) on delete set null,
  created_by_email   text,
  created_at         timestamptz not null default now(),
  constraint return_credit_valid check (
    (refund_kind = 'credito' and credit_balance_usd <= total_usd) or
    (refund_kind = 'reintegro' and credit_balance_usd = 0)
  )
);
create index sale_returns_sale_idx    on sale_returns (sale_id);
create index sale_returns_created_idx on sale_returns (created_at desc);
create index sale_returns_session_idx on sale_returns (cash_session_id);

create table sale_return_lines (
  id              uuid primary key default gen_random_uuid(),
  return_id       uuid not null references sale_returns(id),
  sale_line_id    uuid not null references sale_lines(id),
  variant_id      uuid not null references product_variants(id),
  quantity        int  not null check (quantity > 0),
  unit_refund_usd numeric(12,4) not null check (unit_refund_usd >= 0),
  restock         boolean not null,
  unique (return_id, sale_line_id)
);
create index sale_return_lines_line_idx on sale_return_lines (sale_line_id);

create table sale_return_refunds (
  id         uuid primary key default gen_random_uuid(),
  return_id  uuid not null references sale_returns(id),
  method_id  uuid not null references payment_methods(id),
  currency   text not null check (currency in ('usd', 'ves')),
  amount     numeric(14,2) not null check (amount > 0),
  amount_usd numeric(12,4) not null check (amount_usd > 0),
  reference  text
);
create index sale_return_refunds_return_idx on sale_return_refunds (return_id);

-- Pago de una venta con nota de crédito: de qué devolución sale el saldo.
alter table sale_payments add column credit_return_id uuid references sale_returns(id);

-- -----------------------------------------------------------------------------
-- 3. Caja: los reintegros salen de la caja; la nota de crédito no es dinero.
-- -----------------------------------------------------------------------------
drop function cash_expected(uuid);

create function cash_expected(p_session_id uuid)
returns table (method_id uuid, opening numeric, sales_in numeric, change_out numeric,
               refunds_out numeric, movements_in numeric, movements_out numeric, expected numeric)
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
      join payment_methods pm on pm.id = sp.method_id and not pm.is_credit
     where s.cash_session_id = p_session_id and s.status = 'confirmada'
     group by sp.method_id
  ), r as (
    select rf.method_id, sum(rf.amount) as refunds_out
      from sale_return_refunds rf
      join sale_returns sr on sr.id = rf.return_id
     where sr.cash_session_id = p_session_id
     group by rf.method_id
  ), m as (
    select method_id,
           sum(amount) filter (where kind = 'ingreso') as movements_in,
           sum(amount) filter (where kind = 'retiro')  as movements_out
      from cash_movements where session_id = p_session_id
     group by method_id
  ), ids as (
    select method_id from o union select method_id from p
    union select method_id from r union select method_id from m
  )
  select ids.method_id,
         coalesce(o.amount, 0), coalesce(p.sales_in, 0), coalesce(p.change_out, 0), coalesce(r.refunds_out, 0),
         coalesce(m.movements_in, 0), coalesce(m.movements_out, 0),
         coalesce(o.amount, 0) + coalesce(p.sales_in, 0) - coalesce(p.change_out, 0) - coalesce(r.refunds_out, 0)
           + coalesce(m.movements_in, 0) - coalesce(m.movements_out, 0)
    from ids
    left join o using (method_id)
    left join p using (method_id)
    left join r using (method_id)
    left join m using (method_id);
$$;

revoke execute on function cash_expected(uuid) from public, anon, authenticated;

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
             'opening',       coalesce(e.opening, 0),
             'sales_in',      case when v_blind and pm.is_cash then null else coalesce(e.sales_in, 0) end,
             'change_out',    case when v_blind and pm.is_cash then null else coalesce(e.change_out, 0) end,
             'refunds_out',   case when v_blind and pm.is_cash then null else coalesce(e.refunds_out, 0) end,
             'movements_in',  coalesce(e.movements_in, 0),
             'movements_out', coalesce(e.movements_out, 0),
             'expected',      case when v_blind and pm.is_cash then null else coalesce(e.expected, 0) end,
             'counted',       case when v_blind then null else c.counted end,
             'closed_expected', case when v_blind then null else c.expected end
           ) order by pm.sort_order, pm.name)
      from payment_methods pm
      left join cash_expected(p_session_id) e on e.method_id = pm.id
      left join cash_session_counts c on c.session_id = p_session_id and c.method_id = pm.id
     where not pm.is_credit
       and (pm.is_active or e.method_id is not null or c.method_id is not null)
  ), '[]'::jsonb);
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Registrar una devolución
-- p_lines  : [{ "sale_line_id": uuid, "quantity": int, "restock": bool }]
-- p_refunds: [{ "method_id": uuid, "amount": numeric, "reference": text }]  (solo 'reintegro')
-- -----------------------------------------------------------------------------
create or replace function sales_return(
  p_sale_id     uuid,
  p_lines       jsonb,
  p_reason      text,
  p_refund_kind text,
  p_refunds     jsonb default '[]',
  p_notes       text  default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_me       staff;
  v_sale     sales;
  v_session  uuid;
  v_return   sale_returns;
  v_line     record;
  v_sl       sale_lines;
  v_returned int;
  v_net      numeric;
  v_unit     numeric;
  v_total    numeric := 0;
  v_variants uuid[];
  v_pay      record;
  v_method   payment_methods;
  v_usd      numeric;
  v_refunded numeric := 0;
  v_count    int := 0;
begin
  v_me := current_staff();
  if v_me.user_id is null then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select * into v_sale from sales where id = p_sale_id for update;
  if not found then
    raise exception 'La venta no existe.';
  end if;
  if v_sale.status <> 'confirmada' then
    raise exception 'La venta V-% está anulada.', v_sale.number;
  end if;

  if v_me.role = 'vendedor' then
    if not coalesce((select sellers_can_return from erp_settings), false) then
      raise exception 'Solo un administrador puede registrar devoluciones.' using errcode = '42501';
    end if;
    if v_sale.location_id is distinct from v_me.location_id then
      raise exception 'Solo puedes registrar devoluciones de ventas de tu tienda.' using errcode = '42501';
    end if;
  end if;

  perform inventory_location_name(v_sale.location_id);
  select id into v_session from cash_sessions where location_id = v_sale.location_id and status = 'abierta' for share;
  if v_session is null then
    raise exception 'La caja de % está cerrada. Ábrela para registrar la devolución.',
      (select name from locations where id = v_sale.location_id);
  end if;

  if p_reason is null or p_reason not in (select unnest(enum_range(null::return_reason))::text) then
    raise exception 'Indica el motivo de la devolución.';
  end if;
  if p_refund_kind is null or p_refund_kind not in ('reintegro', 'credito') then
    raise exception 'Indica cómo se reintegra: dinero o nota de crédito.';
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Elige al menos un producto a devolver.';
  end if;

  insert into sale_returns (sale_id, location_id, cash_session_id, customer_id, reason, notes, total_usd,
                            refund_kind, created_by, created_by_email)
  values (v_sale.id, v_sale.location_id, v_session, v_sale.customer_id, p_reason::return_reason,
          nullif(btrim(p_notes), ''), 0, p_refund_kind, auth.uid(), auth.jwt() ->> 'email')
  returning * into v_return;

  select array_agg(sl.variant_id order by sl.variant_id)
    into v_variants
    from jsonb_to_recordset(p_lines) as l(sale_line_id uuid, quantity int, restock boolean)
    join sale_lines sl on sl.id = l.sale_line_id
   where coalesce(l.restock, true);
  if v_variants is not null then
    perform inventory_lock_rows(v_variants, array[v_sale.location_id]);
  end if;

  for v_line in
    select * from jsonb_to_recordset(p_lines) as l(sale_line_id uuid, quantity int, restock boolean)
  loop
    continue when coalesce(v_line.quantity, 0) = 0;
    if v_line.quantity < 0 then
      raise exception 'Las cantidades no pueden ser negativas.';
    end if;

    select * into v_sl from sale_lines where id = v_line.sale_line_id and sale_id = v_sale.id for update;
    if not found then
      raise exception 'Un producto no pertenece a la venta V-%.', v_sale.number;
    end if;

    select coalesce(sum(quantity), 0) into v_returned from sale_return_lines where sale_line_id = v_sl.id;
    if v_line.quantity > v_sl.quantity - v_returned then
      raise exception 'De % quedan % unidades por devolver.',
        (select sku from product_variants where id = v_sl.variant_id), v_sl.quantity - v_returned;
    end if;

    -- Lo pagado por unidad: neto de la línea menos su parte del descuento general.
    v_net  := v_sl.unit_price_usd * v_sl.quantity - v_sl.discount_usd;
    v_unit := case when v_sale.subtotal_usd > 0
                   then (v_net - v_sale.discount_usd * v_net / v_sale.subtotal_usd) / v_sl.quantity
                   else 0 end;

    insert into sale_return_lines (return_id, sale_line_id, variant_id, quantity, unit_refund_usd, restock)
    values (v_return.id, v_sl.id, v_sl.variant_id, v_line.quantity, round(v_unit, 4), coalesce(v_line.restock, true));

    if coalesce(v_line.restock, true) then
      perform inventory_apply(v_sl.variant_id, v_sale.location_id, v_line.quantity, 'devolucion',
                              'D-' || v_return.number, p_sale_id => v_sale.id);
    end if;

    v_total := v_total + v_unit * v_line.quantity;
    v_count := v_count + 1;
  end loop;

  if v_count = 0 then
    raise exception 'Elige al menos un producto a devolver.';
  end if;
  v_total := round(v_total, 2);

  if p_refund_kind = 'credito' then
    update sale_returns set total_usd = v_total, credit_balance_usd = v_total where id = v_return.id
    returning * into v_return;
  else
    for v_pay in
      select * from jsonb_to_recordset(coalesce(p_refunds, '[]')) as l(method_id uuid, amount numeric, reference text)
    loop
      select * into v_method from payment_methods where id = v_pay.method_id and is_active and not is_credit;
      if not found then
        raise exception 'Forma de reintegro inválida.';
      end if;
      if coalesce(round(v_pay.amount, 2), 0) <= 0 then
        raise exception 'El monto de «%» debe ser mayor que 0.', v_method.name;
      end if;
      if v_method.requires_reference and nullif(btrim(v_pay.reference), '') is null then
        raise exception 'Indica la referencia de «%».', v_method.name;
      end if;
      v_usd := case when v_method.currency = 'ves' then round(v_pay.amount, 2) / v_sale.exchange_rate_ves
                    else round(v_pay.amount, 2) end;
      insert into sale_return_refunds (return_id, method_id, currency, amount, amount_usd, reference)
      values (v_return.id, v_method.id, v_method.currency, round(v_pay.amount, 2), round(v_usd, 4),
              nullif(btrim(v_pay.reference), ''));
      v_refunded := v_refunded + v_usd;
    end loop;

    if abs(v_refunded - v_total) > 0.01 then
      raise exception 'El reintegro ($%) debe ser igual al monto de la devolución ($%).', round(v_refunded, 2), v_total;
    end if;

    update sale_returns set total_usd = v_total where id = v_return.id returning * into v_return;

    for v_pay in select distinct method_id from sale_return_refunds where return_id = v_return.id loop
      perform cash_assert_available(v_session, v_pay.method_id);
    end loop;
  end if;

  return jsonb_build_object('id', v_return.id, 'number', v_return.number,
                            'total_usd', v_return.total_usd, 'refund_kind', v_return.refund_kind);
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Ventas: cobrar con nota de crédito (referencia «D-12» o «12»)
-- -----------------------------------------------------------------------------
create or replace function sales_register(
  p_lines            jsonb,
  p_channel          text  default 'tienda',
  p_seller_id        uuid  default null,
  p_location_id      uuid  default null,
  p_discount         jsonb default null,
  p_payments         jsonb default '[]',
  p_change_method_id uuid  default null,
  p_customer_id      uuid  default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_result jsonb;
  v_pay    record;
  v_number int;
  v_credit sale_returns;
begin
  if p_customer_id is not null and not exists (select 1 from customers where id = p_customer_id) then
    raise exception 'El cliente no existe.';
  end if;
  if p_change_method_id is not null and exists (select 1 from payment_methods where id = p_change_method_id and is_credit) then
    raise exception 'El vuelto no se puede entregar en nota de crédito.';
  end if;

  v_result := sales_register_core(p_lines, p_channel, p_seller_id, p_location_id, p_discount, p_payments, p_change_method_id);

  if p_customer_id is not null then
    update sales set customer_id = p_customer_id where id = (v_result ->> 'id')::uuid;
  end if;

  for v_pay in
    select sp.id, sp.amount, sp.reference
      from sale_payments sp
      join payment_methods pm on pm.id = sp.method_id and pm.is_credit
     where sp.sale_id = (v_result ->> 'id')::uuid and sp.kind = 'pago'
  loop
    v_number := nullif(regexp_replace(coalesce(v_pay.reference, ''), '[^0-9]', '', 'g'), '')::int;
    select * into v_credit from sale_returns where number = v_number and refund_kind = 'credito' for update;
    if not found then
      raise exception 'La nota de crédito «%» no existe.', v_pay.reference;
    end if;
    if v_credit.credit_balance_usd < v_pay.amount then
      raise exception 'La nota de crédito D-% solo tiene $% disponibles.', v_credit.number, v_credit.credit_balance_usd;
    end if;
    update sale_returns set credit_balance_usd = credit_balance_usd - v_pay.amount where id = v_credit.id;
    update sale_payments set credit_return_id = v_credit.id, reference = 'D-' || v_credit.number where id = v_pay.id;
  end loop;

  return v_result;
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Anular: no si tiene devoluciones; devuelve el saldo de las notas usadas.
-- -----------------------------------------------------------------------------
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
  if exists (select 1 from sale_returns where sale_id = v_sale.id) then
    raise exception 'La venta V-% tiene devoluciones: no se puede anular.', v_sale.number;
  end if;

  select number into v_closed from cash_sessions where id = v_sale.cash_session_id and status = 'cerrada';
  if v_closed is not null then
    raise exception 'La caja #% de esta venta ya se cerró: no se puede anular. Registra una devolución.', v_closed;
  end if;
  perform inventory_location_name(v_sale.location_id);

  select array_agg(variant_id order by variant_id) into v_variants from sale_lines where sale_id = v_sale.id;
  perform inventory_lock_rows(v_variants, array[v_sale.location_id]);

  for v_line in select variant_id, quantity from sale_lines where sale_id = v_sale.id order by variant_id loop
    perform inventory_apply(v_line.variant_id, v_sale.location_id, v_line.quantity, 'anulacion',
                            'V-' || v_sale.number, p_sale_id => v_sale.id);
  end loop;

  update sale_returns sr
     set credit_balance_usd = sr.credit_balance_usd + sp.amount
    from sale_payments sp
   where sp.sale_id = v_sale.id and sp.credit_return_id = sr.id;

  update sales
     set status          = 'anulada',
         voided_at       = now(),
         voided_by_email = auth.jwt() ->> 'email',
         void_reason     = coalesce(nullif(btrim(p_reason), ''), 'Sin motivo')
   where id = v_sale.id;

  return jsonb_build_object('id', v_sale.id, 'number', v_sale.number);
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. Permisos
--    El personal lee las devoluciones (las notas de crédito se usan en cualquier tienda).
-- -----------------------------------------------------------------------------
alter table sale_returns        enable row level security;
alter table sale_return_lines   enable row level security;
alter table sale_return_refunds enable row level security;

revoke all on sale_returns, sale_return_lines, sale_return_refunds from anon, authenticated;
grant select on sale_returns, sale_return_lines, sale_return_refunds to authenticated;

create policy "personal lee devoluciones" on sale_returns
  for select to authenticated using ((select is_staff()));
create policy "personal lee lineas de devoluciones" on sale_return_lines
  for select to authenticated using ((select is_staff()));
create policy "personal lee reintegros" on sale_return_refunds
  for select to authenticated using ((select is_staff()));

revoke execute on function sales_return(uuid, jsonb, text, text, jsonb, text) from public, anon;
grant  execute on function sales_return(uuid, jsonb, text, text, jsonb, text) to authenticated;
