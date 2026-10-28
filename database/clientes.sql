-- =============================================================================
-- OMRI · CLIENTES
--
-- EJECUTAR DESPUÉS de pagos_caja.sql (SQL Editor de Supabase).
--
--   * customers: documento (V/E/J/G/C/P + número), nombre, teléfono y correo.
--     Un documento no se repite. El número se guarda sin puntos ni guiones.
--   * La venta puede llevar cliente (sales.customer_id). Sin cliente = consumidor final.
--   * El personal (admin y vendedor) busca, crea y edita clientes desde la caja;
--     solo con customers_save. Los clientes no se borran (tienen ventas).
--   * Son datos personales: no son visibles para visitantes de la web.
-- =============================================================================

create table customers (
  id               uuid primary key default gen_random_uuid(),
  doc_type         text not null check (doc_type in ('V', 'E', 'J', 'G', 'C', 'P')),
  doc_number       text not null check (doc_number ~ '^[0-9A-Z]{5,15}$'),
  name             text not null check (length(btrim(name)) >= 2),
  phone            text,
  email            text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_by       uuid references auth.users(id) on delete set null,
  created_by_email text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (doc_type, doc_number)
);
create index customers_doc_idx  on customers (doc_number);
create index customers_name_idx on customers (lower(name));

create trigger trg_customers_updated before update on customers
  for each row execute function set_updated_at();

alter table sales add column customer_id uuid references customers(id);
create index sales_customer_idx on sales (customer_id, placed_at desc);

-- -----------------------------------------------------------------------------
-- Crear (p_id null) o editar un cliente. Devuelve la fila guardada.
-- -----------------------------------------------------------------------------
create or replace function customers_save(
  p_id         uuid,
  p_doc_type   text,
  p_doc_number text,
  p_name       text,
  p_phone      text default null,
  p_email      text default null
) returns customers
language plpgsql security definer set search_path = public
as $$
declare
  v_type text := upper(btrim(coalesce(p_doc_type, '')));
  v_doc  text := upper(regexp_replace(coalesce(p_doc_number, ''), '[^0-9A-Za-z]', '', 'g'));
  v_row  customers;
begin
  if not is_staff() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  if v_type not in ('V', 'E', 'J', 'G', 'C', 'P') then
    raise exception 'Tipo de documento inválido.';
  end if;
  -- "J-12345678-9" o "V20555777": la letra delante sobra si coincide con el tipo.
  if v_type <> 'P' and v_doc ~ ('^' || v_type || '[0-9]') then
    v_doc := substr(v_doc, 2);
  end if;
  if v_type in ('V', 'E') and v_doc !~ '^[0-9]{5,9}$' then
    raise exception 'La cédula debe tener entre 5 y 9 dígitos.';
  end if;
  if v_type in ('J', 'G', 'C') and v_doc !~ '^[0-9]{9}$' then
    raise exception 'El RIF debe tener 9 dígitos (incluido el dígito verificador).';
  end if;
  if v_type = 'P' and v_doc !~ '^[0-9A-Z]{5,15}$' then
    raise exception 'El pasaporte debe tener entre 5 y 15 letras o números.';
  end if;
  if length(btrim(coalesce(p_name, ''))) < 2 then
    raise exception 'Escribe el nombre del cliente.';
  end if;
  if nullif(btrim(p_email), '') is not null and btrim(p_email) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'El correo no es válido.';
  end if;

  begin
    if p_id is null then
      insert into customers (doc_type, doc_number, name, phone, email, created_by, created_by_email)
      values (v_type, v_doc, btrim(p_name), nullif(btrim(p_phone), ''), lower(nullif(btrim(p_email), '')),
              auth.uid(), auth.jwt() ->> 'email')
      returning * into v_row;
    else
      update customers
         set doc_type   = v_type,
             doc_number = v_doc,
             name       = btrim(p_name),
             phone      = nullif(btrim(p_phone), ''),
             email      = lower(nullif(btrim(p_email), ''))
       where id = p_id
      returning * into v_row;
      if not found then
        raise exception 'El cliente no existe.';
      end if;
    end if;
  exception when unique_violation then
    raise exception 'Ya existe un cliente con el documento %-%.', v_type, v_doc;
  end;

  return v_row;
end;
$$;

-- -----------------------------------------------------------------------------
-- sales_register con cliente. La versión anterior queda como función interna
-- (sales_register_core) y esta la envuelve en la misma transacción.
-- -----------------------------------------------------------------------------
alter function sales_register(jsonb, text, uuid, uuid, jsonb, jsonb, uuid) rename to sales_register_core;

create function sales_register(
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
begin
  if p_customer_id is not null and not exists (select 1 from customers where id = p_customer_id) then
    raise exception 'El cliente no existe.';
  end if;

  v_result := sales_register_core(p_lines, p_channel, p_seller_id, p_location_id, p_discount, p_payments, p_change_method_id);

  if p_customer_id is not null then
    update sales set customer_id = p_customer_id where id = (v_result ->> 'id')::uuid;
  end if;

  return v_result;
end;
$$;

-- -----------------------------------------------------------------------------
-- Permisos
-- -----------------------------------------------------------------------------
alter table customers enable row level security;
revoke all on customers from anon, authenticated;
grant select on customers to authenticated;

create policy "personal lee clientes" on customers
  for select to authenticated using ((select is_staff()));

revoke execute on function sales_register_core(jsonb, text, uuid, uuid, jsonb, jsonb, uuid)
  from public, anon, authenticated;

revoke execute on function
  customers_save(uuid, text, text, text, text, text),
  sales_register(jsonb, text, uuid, uuid, jsonb, jsonb, uuid, uuid)
from public, anon;

grant execute on function
  customers_save(uuid, text, text, text, text, text),
  sales_register(jsonb, text, uuid, uuid, jsonb, jsonb, uuid, uuid)
to authenticated;
