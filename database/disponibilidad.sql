-- =============================================================================
-- OMRI · Disponibilidad controlada por el inventario
--
-- EJECUTAR DESPUÉS de inventario.sql (SQL Editor de Supabase).
-- Después de este archivo: disponibilidad_variantes.sql.
--
-- Regla de products.availability:
--   * 'disponible' / 'agotado': los decide el inventario (stock total > 0 o = 0).
--     Si alguien intenta ponerlos a mano, la base guarda el valor real.
--   * 'proximamente': único valor manual. Solo se permite si el producto no
--     tiene stock; al entrar stock pasa solo a 'disponible'.
--   * Un producto nuevo nace 'agotado' (o 'proximamente') hasta que entre stock.
--
-- Este archivo NO cambia la disponibilidad de los productos existentes.
-- Cuando hayas cargado el inventario, pulsa «Sincronizar con la web» en
-- Inventario › Existencias (o ejecuta: select inventory_refresh_availability();).
-- =============================================================================

create or replace function product_stock_total(p_product_id uuid) returns int
language sql stable set search_path = public
as $$
  select coalesce(sum(s.quantity), 0)::int
    from stock_levels s
    join product_variants v on v.id = s.variant_id
   where v.product_id = p_product_id;
$$;

-- -----------------------------------------------------------------------------
-- Recalculo desde el inventario. Marca la transacción para que el guardián de
-- abajo deje pasar el cambio. Devuelve true si cambió algo.
-- -----------------------------------------------------------------------------
drop function if exists refresh_product_availability(uuid);

create function refresh_product_availability(p_product_id uuid) returns boolean
language plpgsql set search_path = public
as $$
declare
  v_target availability;
  v_changed int;
begin
  select case
           when product_stock_total(p.id) > 0 then 'disponible'::availability
           when p.availability = 'proximamente' then p.availability
           else 'agotado'::availability
         end
    into v_target
    from products p
   where p.id = p_product_id;

  perform set_config('omri.availability_sync', 'on', true);
  update products set availability = v_target
   where id = p_product_id and availability is distinct from v_target;
  get diagnostics v_changed = row_count;
  perform set_config('omri.availability_sync', '', true);

  return v_changed > 0;
end;
$$;

-- -----------------------------------------------------------------------------
-- Guardián: cambios manuales (panel, SQL, API) de availability.
-- security definer: lee stock_levels aunque quien edita no tenga permiso.
-- -----------------------------------------------------------------------------
create or replace function products_guard_availability() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_stock int;
begin
  if current_setting('omri.availability_sync', true) = 'on' then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.availability is not distinct from old.availability then
    return new;
  end if;

  v_stock := case when tg_op = 'INSERT' then 0 else product_stock_total(new.id) end;

  if new.availability = 'proximamente' then
    if v_stock > 0 then
      raise exception 'Este producto tiene % unidades en inventario: no puede estar en Próximamente.', v_stock;
    end if;
    return new;
  end if;

  new.availability := case when v_stock > 0 then 'disponible'::availability else 'agotado'::availability end;
  return new;
end;
$$;

drop trigger if exists trg_products_guard_availability on products;
create trigger trg_products_guard_availability
  before insert or update of availability on products
  for each row execute function products_guard_availability();

-- -----------------------------------------------------------------------------
-- Sincronización completa: aplica la regla a TODOS los productos.
-- Devuelve cuántos productos cambiaron.
-- -----------------------------------------------------------------------------
create or replace function inventory_refresh_availability() returns int
language plpgsql security definer set search_path = public
as $$
declare
  v_product uuid;
  v_count   int := 0;
begin
  perform inventory_assert_admin();
  for v_product in select id from products loop
    if refresh_product_availability(v_product) then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- -----------------------------------------------------------------------------
-- Permisos
-- -----------------------------------------------------------------------------
revoke execute on function
  product_stock_total(uuid),
  refresh_product_availability(uuid),
  products_guard_availability()
from public, anon, authenticated;

revoke execute on function inventory_refresh_availability() from public, anon;
grant  execute on function inventory_refresh_availability() to authenticated;
