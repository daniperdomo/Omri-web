-- =============================================================================
-- OMRI · Esquema de base de datos del CATÁLOGO (PostgreSQL 14+)
--
-- Modelo:
--   marcas ──< categorías ──< productos ──< variantes ──< imágenes
--   + exchange_rates y site_settings (independientes)
--
-- Notas de diseño:
--   * La marca de un producto se deduce de su categoría (categories.brand_id).
--   * Todo producto tiene al menos una variante; el SKU vive solo en la variante.
--   * Un producto sin color tiene una única variante con name/hex vacíos.
--   * El precio está en USD en el producto (igual para todas las variantes).
--     El precio en Bs. NO se guarda: se calcula con la tasa más reciente.
--   * Lo que ya no se vende se desactiva (is_active = false), no se borra.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tipos enumerados
-- -----------------------------------------------------------------------------
create type gender_type    as enum ('hombre', 'mujer', 'unisex');
create type availability   as enum ('disponible', 'agotado', 'proximamente');
create type badge_type     as enum ('popular', 'feature', 'tech', 'material', 'new');

-- -----------------------------------------------------------------------------
-- Utilidad: updated_at automático
-- -----------------------------------------------------------------------------
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql set search_path = public;

-- =============================================================================
-- 1. MARCAS (entidad fuerte)
-- =============================================================================
create table brands (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,                -- 'casio', 'cubitt', 'omri' (hash de la URL)
  name        text not null,
  logo_url    text,
  tagline     text,
  description text,
  sort_order  int     not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- =============================================================================
-- 2. CATEGORÍAS (entidad débil de marcas)
--    Identidad real: (brand_id, slug). "Vintage" de Casio y "Vintage" de Cubitt
--    son filas distintas.
-- =============================================================================
create table categories (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references brands(id) on delete cascade,
  slug       text not null,
  name       text not null,
  sort_order int     not null default 0,
  is_active  boolean not null default true,
  unique (brand_id, slug)
);

-- =============================================================================
-- 3. PRODUCTOS (entidad fuerte)
-- =============================================================================
create table products (
  id             uuid primary key default gen_random_uuid(),
  -- on delete restrict: no se puede borrar una categoría (ni, por cascada, una
  -- marca) que tenga productos.
  category_id    uuid not null references categories(id) on delete restrict,
  slug           text not null unique,
  title          text not null,
  subtitle       text,
  description    text,
  price_usd      numeric(10,2) not null check (price_usd >= 0),
  gender         gender_type  not null default 'unisex',
  availability   availability not null default 'disponible',
  badge_label    text,                              -- 'Lo más vendido', 'GPS'
  badge_type     badge_type,
  features       text[] not null default '{}',
  specifications jsonb  not null default '[]',      -- [{"label":"Pantalla","value":"1.43\" AMOLED"}]
  is_featured    boolean not null default false,
  sort_order     int     not null default 0,
  published_at   timestamptz,                       -- base de "Latest Drops"
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint specifications_is_array check (jsonb_typeof(specifications) = 'array')
);
create index products_category_idx     on products (category_id);
create index products_gender_idx       on products (gender);
create index products_availability_idx on products (availability);
create index products_price_idx        on products (price_usd);
create index products_featured_idx     on products (sort_order) where is_featured and is_active;
create index products_published_idx    on products (published_at desc) where is_active;

-- =============================================================================
-- 4. VARIANTES (entidad débil de productos)
--    Unidad contable: cada variante tiene su SKU (TERRA-1, TERRA-3, ...).
-- =============================================================================
create table product_variants (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  sku        text not null unique,
  name       text,                                  -- color; null si el producto no tiene color
  hex        text check (hex ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order int not null default 0,
  unique (product_id, name)
);
create index variants_product_idx on product_variants (product_id, sort_order);
-- como unique(product_id, name) permite varios NULL, garantizamos que un
-- producto sin color tenga una sola variante
create unique index variants_one_colorless on product_variants (product_id) where name is null;

-- =============================================================================
-- 5. IMÁGENES (entidad débil de variantes)
-- =============================================================================
create table product_images (
  id         uuid primary key default gen_random_uuid(),
  variant_id uuid not null references product_variants(id) on delete cascade,
  url        text not null,
  alt        text,
  label      text,                                  -- 'Vista frontal', 'Ángulo 45°'
  sort_order int     not null default 0,
  is_primary boolean not null default false
);
create index product_images_variant_idx on product_images (variant_id, sort_order);
-- una sola imagen principal por variante
create unique index product_images_one_primary on product_images (variant_id) where is_primary;

-- =============================================================================
-- 6. TABLAS INDEPENDIENTES
-- =============================================================================

-- Tasa USD -> Bs. Se usa la fila más reciente; se conserva el historial.
create table exchange_rates (
  id           uuid primary key default gen_random_uuid(),
  rate_ves     numeric(14,4) not null check (rate_ves > 0),   -- Bs. por 1 USD
  source       text not null default 'manual',                -- 'bcv', 'manual'
  effective_at timestamptz not null default now()
);
create index exchange_rates_effective_idx on exchange_rates (effective_at desc);

-- Datos generales del sitio: whatsapp_number, instagram_url, ...
create table site_settings (
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now()
);

-- =============================================================================
-- 7. REGLA: todo producto tiene al menos una variante
--    Se valida al final de la transacción (deferred), así se puede crear el
--    producto y sus variantes en el mismo COMMIT.
-- =============================================================================
create or replace function check_product_has_variant() returns trigger as $$
declare
  pid uuid;
begin
  if tg_table_name = 'products' then
    pid := new.id;
  else
    pid := old.product_id;
  end if;
  -- si el producto ya no existe (borrado en cascada), no hay nada que validar
  if exists (select 1 from products where id = pid)
     and not exists (select 1 from product_variants where product_id = pid) then
    raise exception 'El producto % debe tener al menos una variante', pid
      using errcode = 'check_violation';
  end if;
  return null;
end;
$$ language plpgsql set search_path = public;

create constraint trigger trg_product_needs_variant
  after insert on products
  deferrable initially deferred
  for each row execute function check_product_has_variant();

create constraint trigger trg_variant_delete_keeps_one
  after delete on product_variants
  deferrable initially deferred
  for each row execute function check_product_has_variant();

-- =============================================================================
-- 8. TRIGGERS updated_at
-- =============================================================================
create trigger trg_brands_updated   before update on brands        for each row execute function set_updated_at();
create trigger trg_products_updated before update on products      for each row execute function set_updated_at();
create trigger trg_settings_updated before update on site_settings for each row execute function set_updated_at();

-- =============================================================================
-- 9. DATOS INICIALES
-- =============================================================================
insert into brands (slug, name, sort_order) values
  ('casio',  'Casio',  1),
  ('cubitt', 'Cubitt', 2),
  ('omri',   'Omri',   3);

insert into exchange_rates (rate_ves, source) values (849.56, 'manual');
