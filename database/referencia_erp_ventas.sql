-- =============================================================================
-- OMRI · Esquema de base de datos (PostgreSQL 14+)
-- Tienda: marcas Casio / Cubitt / Omri · precios en USD con equivalente en Bs.
--
-- Compatible con Supabase / Neon / Postgres nativo.
-- Convenciones:
--   * PK uuid (gen_random_uuid) para no exponer conteos de pedidos/clientes.
--   * Dinero en numeric(12,2), nunca float.
--   * Precio base siempre en USD; el monto en VES se calcula con la tasa del día
--     y se "congela" en el pedido.
-- =============================================================================

create extension if not exists citext;

-- -----------------------------------------------------------------------------
-- Tipos enumerados
-- -----------------------------------------------------------------------------
create type user_role        as enum ('customer', 'admin', 'staff');
create type badge_type       as enum ('popular', 'feature', 'tech', 'material', 'new');
create type cart_status      as enum ('active', 'converted', 'abandoned');
create type delivery_method  as enum ('delivery', 'pickup');
create type order_status     as enum (
  'pending',           -- creado, sin pago aún
  'awaiting_payment',  -- cliente indicó método, falta pagar/verificar
  'paid',
  'processing',        -- preparando el pedido
  'shipped',
  'delivered',
  'cancelled',
  'refunded'
);
create type payment_method   as enum (
  'pago_movil', 'zelle', 'bank_transfer', 'card', 'paypal', 'cash', 'other'
);
create type payment_status   as enum ('pending', 'verifying', 'approved', 'rejected', 'refunded');
create type shipment_status  as enum ('preparing', 'in_transit', 'delivered', 'returned');
create type discount_type    as enum ('percent', 'fixed_usd');
create type stock_reason     as enum (
  'purchase_in',   -- ingreso de mercancía
  'sale',          -- venta confirmada
  'reserve',       -- reserva al crear pedido
  'release',       -- liberación de reserva (cancelación/expiración)
  'return',        -- devolución
  'adjustment'     -- ajuste manual
);

-- -----------------------------------------------------------------------------
-- Utilidad: updated_at automático
-- -----------------------------------------------------------------------------
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- =============================================================================
-- 1. CATÁLOGO
-- =============================================================================

-- Marcas: casio, cubitt, omri  (BRANDS_DATA en catalogData.js)
create table brands (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,              -- 'casio' (coincide con el hash de la URL)
  name        text not null,
  logo_url    text,
  tagline     text,
  description text,
  sort_order  int  not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Subcategorías por marca: G-SHOCK, Edifice, Vintage, Para damas, ...
create table categories (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references brands(id) on delete cascade,
  slug       text not null,
  name       text not null,
  sort_order int  not null default 0,
  is_active  boolean not null default true,
  unique (brand_id, slug)
);

-- Producto = ficha que ve el cliente (título, descripción, specs)
create table products (
  id             uuid primary key default gen_random_uuid(),
  brand_id       uuid not null references brands(id),
  category_id    uuid references categories(id) on delete set null,
  slug           text not null unique,
  title          text not null,
  subtitle       text,                            -- subTitle del frontend
  description    text,
  badge_label    text,                            -- 'Lo más vendido', 'GPS', ...
  badge_type     badge_type,
  features       text[] not null default '{}',    -- lista de características
  specifications jsonb  not null default '[]',    -- [{"label":"Pantalla","value":"1.43\" AMOLED"}]
  is_featured    boolean not null default false,  -- orden "Destacados" / Latest Drops
  is_active      boolean not null default true,
  published_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint specifications_is_array check (jsonb_typeof(specifications) = 'array')
);
create index products_brand_idx    on products (brand_id) where is_active;
create index products_category_idx on products (category_id) where is_active;
create index products_featured_idx on products (is_featured) where is_active;

-- Variante = lo que realmente se compra (color + SKU + precio + stock).
-- Un producto sin colores tiene una única variante por defecto.
create table product_variants (
  id                uuid primary key default gen_random_uuid(),
  product_id        uuid not null references products(id) on delete cascade,
  sku               text not null unique,          -- 'CT-TERRA58'
  color_name        text,                          -- 'Verde militar'
  color_hex         text check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  price_usd         numeric(12,2) not null check (price_usd >= 0),
  compare_at_usd    numeric(12,2) check (compare_at_usd is null or compare_at_usd >= price_usd),
  stock_quantity    int not null default 0 check (stock_quantity >= 0),
  reserved_quantity int not null default 0 check (reserved_quantity >= 0),
  weight_grams      int check (weight_grams is null or weight_grams > 0),
  sort_order        int not null default 0,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  -- nunca reservar más de lo que hay
  constraint reserved_lte_stock check (reserved_quantity <= stock_quantity)
);
create index variants_product_idx on product_variants (product_id);

-- Galería (thumbnails de la PDP). variant_id null = imagen común a todas las variantes
create table product_images (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  variant_id uuid references product_variants(id) on delete cascade,
  url        text not null,
  alt        text,
  label      text,                                 -- 'Vista frontal', 'Ángulo 45°'
  sort_order int not null default 0,
  is_primary boolean not null default false
);
create index product_images_product_idx on product_images (product_id, sort_order);
-- solo una imagen principal por producto
create unique index product_images_one_primary on product_images (product_id) where is_primary;

-- Tasa de cambio USD -> VES (hoy hardcodeada como 849.56 en ProductDetailPage)
create table exchange_rates (
  id           uuid primary key default gen_random_uuid(),
  rate_ves     numeric(14,4) not null check (rate_ves > 0),   -- 1 USD = X Bs.
  source       text not null default 'manual',                -- 'bcv', 'manual', ...
  effective_at timestamptz not null default now()
);
create index exchange_rates_effective_idx on exchange_rates (effective_at desc);

-- =============================================================================
-- 2. CLIENTES
-- =============================================================================

-- Si usas Supabase Auth: auth_user_id referencia a auth.users(id).
create table customers (
  id           uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  email        citext not null unique,
  full_name    text not null,
  phone        text,
  document_id  text,                               -- cédula / RIF (facturación)
  role         user_role not null default 'customer',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table addresses (
  id             uuid primary key default gen_random_uuid(),
  customer_id    uuid not null references customers(id) on delete cascade,
  label          text,                             -- 'Casa', 'Oficina'
  recipient_name text not null,
  phone          text not null,
  country        char(2) not null default 'VE',
  state          text not null,
  city           text not null,
  address_line1  text not null,
  address_line2  text,
  reference      text,                             -- punto de referencia
  postal_code    text,
  is_default     boolean not null default false,
  created_at     timestamptz not null default now()
);
create index addresses_customer_idx on addresses (customer_id);
create unique index addresses_one_default on addresses (customer_id) where is_default;

-- Favoritos (el corazón de la PDP)
create table wishlist_items (
  customer_id uuid not null references customers(id) on delete cascade,
  product_id  uuid not null references products(id)  on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (customer_id, product_id)
);

-- =============================================================================
-- 3. CARRITO
-- =============================================================================

-- Un carrito puede ser anónimo (session_token en localStorage) o de un cliente.
create table carts (
  id            uuid primary key default gen_random_uuid(),
  customer_id   uuid references customers(id) on delete cascade,
  session_token text unique,
  status        cart_status not null default 'active',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint cart_has_owner check (customer_id is not null or session_token is not null)
);
create index carts_customer_idx on carts (customer_id);

create table cart_items (
  id         uuid primary key default gen_random_uuid(),
  cart_id    uuid not null references carts(id) on delete cascade,
  variant_id uuid not null references product_variants(id) on delete cascade,
  quantity   int  not null check (quantity > 0),
  added_at   timestamptz not null default now(),
  unique (cart_id, variant_id)
);

-- =============================================================================
-- 4. PROMOCIONES
-- =============================================================================
create table coupons (
  id            uuid primary key default gen_random_uuid(),
  code          citext not null unique,
  discount_type discount_type not null,
  discount_value numeric(12,2) not null check (discount_value > 0),
  min_order_usd numeric(12,2) not null default 0,
  max_uses      int check (max_uses is null or max_uses > 0),
  used_count    int not null default 0,
  starts_at     timestamptz,
  expires_at    timestamptz,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  constraint percent_max_100 check (discount_type <> 'percent' or discount_value <= 100)
);

-- =============================================================================
-- 5. PEDIDOS
-- =============================================================================
create sequence order_number_seq start 1001;

create table orders (
  id               uuid primary key default gen_random_uuid(),
  order_number     bigint not null unique default nextval('order_number_seq'),  -- visible al cliente: #1001
  customer_id      uuid references customers(id) on delete set null,
  -- datos de contacto congelados (permite compra como invitado)
  contact_email    citext not null,
  contact_name     text   not null,
  contact_phone    text,
  document_id      text,
  status           order_status not null default 'pending',
  delivery_method  delivery_method not null default 'delivery',
  -- dirección de envío congelada (no depende de que el cliente edite/borre su libreta)
  shipping_address jsonb,
  -- montos (base USD) + tasa congelada
  exchange_rate_ves numeric(14,4) not null check (exchange_rate_ves > 0),
  subtotal_usd     numeric(12,2) not null check (subtotal_usd >= 0),
  discount_usd     numeric(12,2) not null default 0 check (discount_usd >= 0),
  shipping_usd     numeric(12,2) not null default 0 check (shipping_usd >= 0),
  tax_usd          numeric(12,2) not null default 0 check (tax_usd >= 0),
  total_usd        numeric(12,2) not null check (total_usd >= 0),
  total_ves        numeric(16,2) not null check (total_ves >= 0),
  coupon_id        uuid references coupons(id) on delete set null,
  customer_notes   text,
  internal_notes   text,
  placed_at        timestamptz not null default now(),
  cancelled_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint delivery_needs_address check (delivery_method = 'pickup' or shipping_address is not null),
  constraint total_matches check (total_usd = subtotal_usd - discount_usd + shipping_usd + tax_usd)
);
create index orders_customer_idx on orders (customer_id, placed_at desc);
create index orders_status_idx   on orders (status, placed_at desc);

-- Líneas del pedido: se copian título/SKU/precio (snapshot) para que el historial
-- no cambie si luego editas o borras el producto.
create table order_items (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references orders(id) on delete cascade,
  variant_id     uuid references product_variants(id) on delete set null,
  product_title  text not null,
  variant_label  text,                             -- 'Verde militar'
  sku            text not null,
  image_url      text,
  unit_price_usd numeric(12,2) not null check (unit_price_usd >= 0),
  quantity       int not null check (quantity > 0),
  line_total_usd numeric(12,2) generated always as (unit_price_usd * quantity) stored
);
create index order_items_order_idx on order_items (order_id);

-- Historial de estados (auditoría + "línea de tiempo" para el cliente)
create table order_status_history (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references orders(id) on delete cascade,
  status     order_status not null,
  note       text,
  changed_by uuid references customers(id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_status_history_order_idx on order_status_history (order_id, created_at);

-- =============================================================================
-- 6. PAGOS Y ENVÍOS
-- =============================================================================

-- Un pedido puede tener varios pagos (intento rechazado + reintento, pago dividido).
-- Pago móvil / Zelle / transferencia requieren verificación manual: referencia + comprobante.
create table payments (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references orders(id) on delete cascade,
  method        payment_method not null,
  status        payment_status not null default 'pending',
  amount_usd    numeric(12,2) not null check (amount_usd > 0),
  amount_ves    numeric(16,2),                     -- si se pagó en Bs.
  reference     text,                              -- nº de referencia bancaria
  proof_url     text,                              -- captura del comprobante
  provider_data jsonb,                             -- respuesta de pasarela (Stripe/PayPal/...)
  verified_by   uuid references customers(id) on delete set null,
  verified_at   timestamptz,
  paid_at       timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index payments_order_idx  on payments (order_id);
create index payments_status_idx on payments (status);
-- evita registrar dos veces el mismo comprobante bancario
create unique index payments_method_reference_uq on payments (method, reference) where reference is not null;

create table shipments (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references orders(id) on delete cascade,
  carrier         text,                            -- MRW, Zoom, Tealca, delivery propio...
  tracking_number text,
  status          shipment_status not null default 'preparing',
  shipped_at      timestamptz,
  delivered_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index shipments_order_idx on shipments (order_id);

-- =============================================================================
-- 7. INVENTARIO (libro de movimientos: trazabilidad de cada unidad)
-- =============================================================================
create table inventory_movements (
  id         uuid primary key default gen_random_uuid(),
  variant_id uuid not null references product_variants(id) on delete cascade,
  order_id   uuid references orders(id) on delete set null,
  delta      int not null check (delta <> 0),      -- +ingreso / -salida
  reason     stock_reason not null,
  note       text,
  created_by uuid references customers(id) on delete set null,
  created_at timestamptz not null default now()
);
create index inventory_movements_variant_idx on inventory_movements (variant_id, created_at desc);

-- =============================================================================
-- 8. TRIGGERS updated_at
-- =============================================================================
create trigger trg_brands_updated    before update on brands           for each row execute function set_updated_at();
create trigger trg_products_updated  before update on products         for each row execute function set_updated_at();
create trigger trg_variants_updated  before update on product_variants for each row execute function set_updated_at();
create trigger trg_customers_updated before update on customers        for each row execute function set_updated_at();
create trigger trg_carts_updated     before update on carts            for each row execute function set_updated_at();
create trigger trg_orders_updated    before update on orders           for each row execute function set_updated_at();
create trigger trg_payments_updated  before update on payments         for each row execute function set_updated_at();
create trigger trg_shipments_updated before update on shipments        for each row execute function set_updated_at();

-- =============================================================================
-- 9. VISTAS PARA EL FRONTEND
-- =============================================================================

-- Tasa vigente
create view current_exchange_rate as
  select rate_ves, source, effective_at
  from exchange_rates
  order by effective_at desc
  limit 1;

-- Lo que consume CatalogPage: precio desde, existencia, imagen, marca, categoría.
create view product_catalog as
select
  p.id,
  p.slug,
  b.slug            as brand,
  c.name            as category,
  p.title,
  p.subtitle,
  p.badge_label,
  p.badge_type,
  p.is_featured,
  min(v.price_usd)  as price_usd,
  coalesce(bool_or(v.stock_quantity - v.reserved_quantity > 0), false) as in_stock,
  (select url from product_images i
     where i.product_id = p.id
     order by i.is_primary desc, i.sort_order limit 1) as image_url,
  coalesce(
    jsonb_agg(jsonb_build_object('name', v.color_name, 'hex', v.color_hex) order by v.sort_order)
      filter (where v.color_name is not null),
    '[]'::jsonb
  ) as colors
from products p
join brands b               on b.id = p.brand_id and b.is_active
left join categories c      on c.id = p.category_id
join product_variants v     on v.product_id = p.id and v.is_active
where p.is_active
group by p.id, b.slug, c.name;

-- =============================================================================
-- 10. DATOS SEMILLA MÍNIMOS
-- =============================================================================
insert into brands (slug, name, sort_order) values
  ('casio',  'Casio',  1),
  ('cubitt', 'Cubitt', 2),
  ('omri',   'Omri',   3);

insert into exchange_rates (rate_ves, source) values (849.56, 'manual');
