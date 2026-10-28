-- =============================================================================
-- OMRI · DESCUENTOS en ventas
--
-- EJECUTAR DESPUÉS de ventas.sql (SQL Editor de Supabase).
--
-- Cómo se calcula una venta:
--   bruto de la línea  = precio de lista × cantidad
--   descuento de línea = % del bruto, o un monto en $ para toda la línea
--   subtotal           = Σ (bruto − descuento de línea)
--   descuento general  = % del subtotal, o un monto en $
--   total              = subtotal − descuento general
--   (todo redondeado a centavos; el panel usa la misma regla)
--
-- Quién puede descontar:
--   * admin    : sin límite.
--   * vendedor : cada línea y el descuento total de la venta (líneas + general)
--                hasta erp_settings.seller_max_discount_pct del bruto.
--                Con 0 (valor inicial) el vendedor no puede descontar.
--
-- El precio de lista ya no se cambia a mano: para cobrar menos se usa un descuento.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Ajustes privados del ERP (una sola fila)
--    site_settings es pública: aquí van los ajustes que solo ve el personal.
-- -----------------------------------------------------------------------------
create table erp_settings (
  id                      boolean primary key default true check (id),
  seller_max_discount_pct numeric(5,2) not null default 0
                          check (seller_max_discount_pct between 0 and 100),
  updated_at              timestamptz not null default now()
);
insert into erp_settings default values;

create trigger trg_erp_settings_updated before update on erp_settings
  for each row execute function set_updated_at();

alter table erp_settings enable row level security;
revoke all on erp_settings from anon, authenticated;
grant select on erp_settings to authenticated;
grant update (seller_max_discount_pct) on erp_settings to authenticated;

create policy "personal lee ajustes del erp" on erp_settings
  for select to authenticated using ((select is_staff()));
create policy "admin cambia ajustes del erp" on erp_settings
  for update to authenticated using ((select is_admin())) with check ((select is_admin()));

-- -----------------------------------------------------------------------------
-- 2. Columnas nuevas (las ventas anteriores quedan sin descuento)
-- -----------------------------------------------------------------------------
alter table sale_lines
  add column discount_usd numeric(12,2) not null default 0 check (discount_usd >= 0),
  add constraint line_discount_within_gross check (discount_usd <= unit_price_usd * quantity);

alter table sales
  add column subtotal_usd numeric(12,2),
  add column discount_usd numeric(12,2) not null default 0 check (discount_usd >= 0);
update sales set subtotal_usd = total_usd;
alter table sales
  alter column subtotal_usd set not null,
  add constraint sale_subtotal_positive check (subtotal_usd >= 0),
  add constraint sale_total_matches check (total_usd = subtotal_usd - discount_usd);

-- -----------------------------------------------------------------------------
-- 3. Monto de un descuento. p_type: 'pct' | 'usd'. Sin valor = 0.
-- -----------------------------------------------------------------------------
create or replace function sales_discount_amount(p_base numeric, p_type text, p_value numeric) returns numeric
language plpgsql immutable set search_path = public
as $$
begin
  if p_value is null or p_value = 0 then
    return 0;
  end if;
  if p_value < 0 then
    raise exception 'Los descuentos no pueden ser negativos.';
  end if;
  if p_type = 'pct' then
    if p_value > 100 then
      raise exception 'Un descuento no puede superar el 100%%.';
    end if;
    return round(p_base * p_value / 100, 2);
  elsif p_type = 'usd' then
    if round(p_value, 2) > p_base then
      raise exception 'El descuento de $% supera el importe de $%.', round(p_value, 2), p_base;
    end if;
    return round(p_value, 2);
  end if;
  raise exception 'Tipo de descuento inválido.';
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. sales_register con descuentos
-- p_lines   : [{ "variant_id": uuid, "quantity": int,
--               "discount_type": "pct" | "usd", "discount_value": numeric }]
-- p_discount: { "type": "pct" | "usd", "value": numeric }   (descuento general)
-- -----------------------------------------------------------------------------
drop function sales_register(jsonb, text, uuid, uuid);

create function sales_register(
  p_lines       jsonb,
  p_channel     text  default 'tienda',
  p_seller_id   uuid  default null,
  p_location_id uuid  default null,
  p_discount    jsonb default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_me        staff;
  v_seller    staff;
  v_location  uuid;
  v_channel   sale_channel;
  v_rate      numeric;
  v_cap       numeric;
  v_variants  uuid[];
  v_sale      sales;
  v_line      record;
  v_list      numeric;
  v_gross     numeric;
  v_line_disc numeric;
  v_line_id   uuid;
  v_gross_sum numeric := 0;
  v_line_sum  numeric := 0;
  v_subtotal  numeric := 0;
  v_discount  numeric;
  v_lines     int := 0;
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

  -- null = sin límite (admin)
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

  insert into sales (location_id, channel, seller_id, exchange_rate_ves, subtotal_usd, total_usd, total_ves, created_by, created_by_email)
  values (v_location, v_channel, v_seller.user_id, v_rate, 0, 0, 0, auth.uid(), auth.jwt() ->> 'email')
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

  -- Tolerancia de medio centavo por redondeo de cada monto.
  if v_cap is not null and v_line_sum + v_discount > v_gross_sum * v_cap / 100 + 0.005 * (v_lines + 1) then
    raise exception 'El descuento total de la venta supera tu máximo del % %%.', trim_scale(v_cap);
  end if;

  update sales
     set subtotal_usd = v_subtotal,
         discount_usd = v_discount,
         total_usd    = v_subtotal - v_discount,
         total_ves    = round((v_subtotal - v_discount) * v_rate, 2)
   where id = v_sale.id
  returning * into v_sale;

  return jsonb_build_object(
    'id', v_sale.id, 'number', v_sale.number,
    'total_usd', v_sale.total_usd, 'total_ves', v_sale.total_ves
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Permisos
-- -----------------------------------------------------------------------------
revoke execute on function sales_discount_amount(numeric, text, numeric) from public, anon, authenticated;

revoke execute on function sales_register(jsonb, text, uuid, uuid, jsonb) from public, anon;
grant  execute on function sales_register(jsonb, text, uuid, uuid, jsonb) to authenticated;

-- =============================================================================
-- Después de ejecutar: Panel › Configuración › Ventas, fija el descuento
-- máximo de los vendedores (empieza en 0 %).
-- =============================================================================
