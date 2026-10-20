-- =============================================================================
-- OMRI · Disponibilidad por variante (color / SKU)
--
-- EJECUTAR DESPUÉS de disponibilidad.sql (SQL Editor de Supabase).
--
-- La web muestra una tarjeta por color, así que cada variante necesita su
-- propio estado. product_variants.in_stock (público, solo sí/no):
--   * true  = la variante tiene stock en alguna ubicación
--   * false = sin stock
--   * null  = el producto todavía no ha tenido movimientos de inventario:
--             la web usa products.availability (valor manual de antes)
-- products.availability sigue siendo 'disponible' si CUALQUIER variante tiene stock.
-- Ambos los mantiene la base; nadie los edita a mano.
-- =============================================================================

alter table product_variants add column if not exists in_stock boolean;

-- -----------------------------------------------------------------------------
-- Recalcula las variantes de un producto y el producto. Devuelve true si cambió algo.
-- -----------------------------------------------------------------------------
drop function if exists refresh_product_availability(uuid);

create function refresh_product_availability(p_product_id uuid) returns boolean
language plpgsql set search_path = public
as $$
declare
  v_target   availability;
  v_variants int;
  v_product  int;
begin
  perform set_config('omri.availability_sync', 'on', true);

  update product_variants v
     set in_stock = t.units > 0
    from (
      select pv.id, coalesce(sum(s.quantity), 0) as units
        from product_variants pv
        left join stock_levels s on s.variant_id = pv.id
       where pv.product_id = p_product_id
       group by pv.id
    ) t
   where v.id = t.id and v.in_stock is distinct from (t.units > 0);
  get diagnostics v_variants = row_count;

  select case
           when product_stock_total(p.id) > 0 then 'disponible'::availability
           when p.availability = 'proximamente' then p.availability
           else 'agotado'::availability
         end
    into v_target
    from products p
   where p.id = p_product_id;

  update products set availability = v_target
   where id = p_product_id and availability is distinct from v_target;
  get diagnostics v_product = row_count;

  perform set_config('omri.availability_sync', '', true);
  return v_variants + v_product > 0;
end;
$$;

-- -----------------------------------------------------------------------------
-- Guardián de in_stock: una variante nueva nace sin stock y el valor solo lo
-- cambia el inventario.
-- -----------------------------------------------------------------------------
create or replace function product_variants_guard_in_stock() returns trigger
language plpgsql set search_path = public
as $$
begin
  if current_setting('omri.availability_sync', true) = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.in_stock := false;
  else
    new.in_stock := old.in_stock;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_variants_guard_in_stock on product_variants;
create trigger trg_variants_guard_in_stock
  before insert or update of in_stock on product_variants
  for each row execute function product_variants_guard_in_stock();

revoke execute on function
  refresh_product_availability(uuid),
  product_variants_guard_in_stock()
from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Aplica la regla ya a los productos que tienen inventario (el resto conserva
-- su disponibilidad manual hasta su primer movimiento o la sincronización).
-- -----------------------------------------------------------------------------
select refresh_product_availability(product_id)
  from (
    select distinct v.product_id
      from stock_levels s
      join product_variants v on v.id = s.variant_id
  ) con_inventario;
