-- =============================================================================
-- OMRI · PEDIDOS WEB + CONCILIACIÓN BDV
-- =============================================================================

create sequence if not exists public.web_orders_number_seq start with 1001;
revoke all on sequence public.web_orders_number_seq from public, anon, authenticated;

create table if not exists public.web_orders (
  id                     uuid primary key default gen_random_uuid(),
  number                 int not null unique default nextval('public.web_orders_number_seq'),
  code                   text generated always as ('OMRI-' || number::text) stored unique,
  status                 text not null default 'pagado'
                         check (status in ('pagado', 'pendiente_verificacion', 'preparando', 'despachado', 'entregado', 'cancelado')),
  payment_method         text not null default 'pago_movil'
                         check (payment_method in ('pago_movil')),
  payment_status         text not null
                         check (payment_status in ('verified', 'pending_verification')),
  customer_id            uuid references public.customers(id) on delete set null,
  bdv_reconciliation_id  uuid references public.bdv_reconciliations(id) on delete set null,
  sale_id                uuid references public.sales(id) on delete set null,
  customer_email         text not null,
  customer_doc_type      text not null check (customer_doc_type in ('V', 'E', 'J', 'G', 'C', 'P')),
  customer_doc_number    text not null,
  customer_name          text not null,
  customer_phone         text not null,
  customer_company       text,
  marketing_opt_in       boolean not null default false,
  shipping_method        text not null check (shipping_method in ('zoom', 'delivery-pzo')),
  shipping_state         text not null,
  shipping_city          text not null,
  shipping_address       text not null,
  shipping_apartment     text,
  shipping_postal_code   text,
  zoom_office_id         int,
  zoom_office_label      text,
  shipping_cost_label    text not null,
  free_shipping          boolean not null default false,
  exchange_rate_ves      numeric(14,4) not null check (exchange_rate_ves > 0),
  exchange_rate_source   text not null default 'bcv' check (exchange_rate_source in ('bcv', 'exchange_rates')),
  subtotal_usd           numeric(12,2) not null check (subtotal_usd > 0),
  total_usd              numeric(12,2) not null check (total_usd > 0),
  total_ves              numeric(14,2) not null check (total_ves > 0),
  pm_bank_code           text not null,
  pm_payer_phone         text not null,
  pm_payer_cedula        text not null,
  pm_reference           text not null,
  pm_payment_date        date not null,
  pm_destination_phone   text not null,
  bdv_environment        text not null default 'prod' check (bdv_environment in ('qa', 'prod')),
  bdv_message            text,
  customer_note          text,
  staff_notes            text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

drop trigger if exists trg_web_orders_updated on public.web_orders;
create trigger trg_web_orders_updated
  before update on public.web_orders
  for each row execute function public.set_updated_at();

create index if not exists web_orders_created_idx
  on public.web_orders (created_at desc);

create index if not exists web_orders_status_idx
  on public.web_orders (status, created_at desc);

create index if not exists web_orders_customer_idx
  on public.web_orders (customer_id)
  where customer_id is not null;

create index if not exists web_orders_bdv_rec_idx
  on public.web_orders (bdv_reconciliation_id)
  where bdv_reconciliation_id is not null;

create index if not exists web_orders_sale_idx
  on public.web_orders (sale_id)
  where sale_id is not null;

create table if not exists public.web_order_lines (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references public.web_orders(id) on delete cascade,
  product_id     uuid not null references public.products(id),
  variant_id     uuid not null references public.product_variants(id),
  sku            text,
  product_title  text not null,
  color_name     text,
  quantity       int not null check (quantity > 0),
  unit_price_usd numeric(12,2) not null check (unit_price_usd > 0),
  line_total_usd numeric(12,2) not null check (line_total_usd > 0),
  unique (order_id, variant_id)
);

create index if not exists web_order_lines_order_idx
  on public.web_order_lines (order_id);

create index if not exists web_order_lines_product_idx
  on public.web_order_lines (product_id);

create index if not exists web_order_lines_variant_idx
  on public.web_order_lines (variant_id);

alter table public.bdv_reconciliations
  add column if not exists web_order_id uuid references public.web_orders(id) on delete set null;

create index if not exists bdv_reconciliations_web_order_idx
  on public.bdv_reconciliations (web_order_id)
  where web_order_id is not null;

create unique index if not exists bdv_reconciliations_web_order_verified_uq
  on public.bdv_reconciliations (web_order_id)
  where web_order_id is not null and status = 'verified';

create or replace function public.bdv_reconciliations_sync_web_order() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.web_order_id is not null then
    if new.sale_id is not null and old.sale_id is distinct from new.sale_id then
      update public.web_orders
         set sale_id = new.sale_id
       where id = new.web_order_id
         and sale_id is null;
    elsif new.sale_id is null and old.sale_id is not null then
      update public.web_orders
         set sale_id = null
       where id = new.web_order_id
         and sale_id = old.sale_id;
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.bdv_reconciliations_sync_web_order() from public, anon, authenticated;

drop trigger if exists trg_bdv_reconciliations_sync_web_order on public.bdv_reconciliations;
create trigger trg_bdv_reconciliations_sync_web_order
  after update of sale_id on public.bdv_reconciliations
  for each row execute function public.bdv_reconciliations_sync_web_order();

alter table public.web_orders enable row level security;
alter table public.web_order_lines enable row level security;

revoke all on public.web_orders, public.web_order_lines from public, anon, authenticated;
grant select on public.web_orders, public.web_order_lines to authenticated;
grant update (status, staff_notes, sale_id) on public.web_orders to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename = 'web_orders'
       and policyname = 'personal lee pedidos web'
  ) then
    create policy "personal lee pedidos web" on public.web_orders
      for select to authenticated
      using ((select public.is_staff()));
  end if;

  if not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename = 'web_orders'
       and policyname = 'personal actualiza pedidos web'
  ) then
    create policy "personal actualiza pedidos web" on public.web_orders
      for update to authenticated
      using ((select public.is_staff()))
      with check ((select public.is_staff()));
  end if;

  if not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename = 'web_order_lines'
       and policyname = 'personal lee lineas de pedidos web'
  ) then
    create policy "personal lee lineas de pedidos web" on public.web_order_lines
      for select to authenticated
      using ((select public.is_staff()));
  end if;
end $$;
