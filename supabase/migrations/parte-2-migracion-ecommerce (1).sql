
-- ============================================================
-- E-COMMERCE DE ROPA - MIGRACION INICIAL
-- Supabase / PostgreSQL
-- Ejecutar una sola vez en SQL Editor sobre un proyecto nuevo.
-- ============================================================

begin;

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. TIPOS
-- ------------------------------------------------------------
do $$ begin
  create type public.app_order_status as enum (
    'por_confirmar_pago', 'pagado', 'enviado', 'entregado', 'cancelado'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.app_coupon_type as enum ('porcentaje', 'monto_fijo');
exception when duplicate_object then null;
end $$;

-- ------------------------------------------------------------
-- 3. TABLAS
-- ------------------------------------------------------------

-- Configuración: exactamente una fila, identificada por id = 1.
create table public.store_settings (
  id smallint primary key default 1 check (id = 1),
  name text not null default 'Mi tienda',
  logo_url text,
  primary_color text not null default '#111827',
  whatsapp text,
  tiktok text,
  instagram text,
  address text,
  qr_image_url text,
  bank_name text,
  account_holder text,
  account_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.store_settings (id)
values (1)
on conflict (id) do nothing;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'owner' check (role = 'owner'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- La función se crea después de profiles porque consulta esa tabla.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'owner'
  );
$$;

revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to authenticated;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  show_in_store boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  description text,
  price numeric(12,2) not null check (price >= 0),
  sale_price numeric(12,2) check (sale_price is null or sale_price >= 0),
  tiktok_video_url text,
  show_in_store boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_sale_price_check
    check (sale_price is null or sale_price < price)
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_url text not null,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

-- La imagen con menor position es la portada.
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null,
  color text not null,
  quantity_available integer not null default 0 check (quantity_available >= 0),
  optional_price numeric(12,2) check (optional_price is null or optional_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_variants_unique unique (product_id, size, color)
);

create table public.shipping_zones (
  id uuid primary key default gen_random_uuid(),
  city text not null unique,
  cost numeric(12,2) not null default 0 check (cost >= 0),
  store_pickup_available boolean not null default false,
  show_in_store boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type public.app_coupon_type not null,
  discount_value numeric(12,2) not null check (discount_value > 0),
  minimum_purchase numeric(12,2) not null default 0 check (minimum_purchase >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  uses_count integer not null default 0 check (uses_count >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  show_in_store boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint coupons_dates_check
    check (expires_at is null or starts_at is null or expires_at > starts_at)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  buyer_name text not null,
  buyer_phone text not null,
  buyer_email text,
  shipping_method text not null check (shipping_method in ('envio', 'recojo')),
  shipping_city text,
  shipping_address text,
  shipping_cost numeric(12,2) not null default 0 check (shipping_cost >= 0),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  total numeric(12,2) not null check (total >= 0),
  coupon_id uuid references public.coupons(id) on delete set null,
  coupon_code text,
  status public.app_order_status not null default 'por_confirmar_pago',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_shipping_check check (
    (shipping_method = 'recojo' and shipping_city is null)
    or
    (shipping_method = 'envio' and shipping_city is not null)
  )
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  size text not null,
  color text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  previous_status public.app_order_status,
  new_status public.app_order_status not null,
  note text,
  changed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.payment_proofs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  file_path text not null,
  uploaded_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 4. INDICES
-- ------------------------------------------------------------
create index if not exists products_category_id_idx on public.products(category_id);
create index if not exists products_store_visible_idx on public.products(show_in_store);
create index if not exists product_images_product_position_idx on public.product_images(product_id, position);
create index if not exists product_variants_product_idx on public.product_variants(product_id);
create index if not exists shipping_zones_visible_idx on public.shipping_zones(show_in_store);
create index if not exists orders_status_created_idx on public.orders(status, created_at desc);
create index if not exists orders_phone_idx on public.orders(buyer_phone);
create index if not exists order_items_order_idx on public.order_items(order_id);
create index if not exists order_status_history_order_idx on public.order_status_history(order_id, created_at desc);
create index if not exists payment_proofs_order_idx on public.payment_proofs(order_id);
create index if not exists coupons_code_idx on public.coupons(code);

-- ------------------------------------------------------------
-- 5. UPDATED_AT AUTOMATICO
-- ------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'store_settings','profiles','categories','products',
    'product_variants','shipping_zones','coupons','orders'
  ] loop
    execute format(
      'drop trigger if exists set_%I_updated_at on public.%I',
      t, t
    );
    execute format(
      'create trigger set_%I_updated_at before update on public.%I
       for each row execute function public.set_updated_at()',
      t, t
    );
  end loop;
end $$;

-- ------------------------------------------------------------
-- 6. RLS
-- ------------------------------------------------------------
alter table public.store_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.shipping_zones enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payment_proofs enable row level security;

-- Lectura pública de datos necesarios para la tienda.
create policy "public_read_store_settings"
on public.store_settings for select to anon, authenticated
using (true);

create policy "public_read_visible_categories"
on public.categories for select to anon, authenticated
using (show_in_store = true or (select public.is_owner()));

create policy "public_read_visible_products"
on public.products for select to anon, authenticated
using (show_in_store = true or (select public.is_owner()));

create policy "public_read_product_images"
on public.product_images for select to anon, authenticated
using (
  exists (
    select 1 from public.products p
    where p.id = product_id
      and (p.show_in_store = true or (select public.is_owner()))
  )
);

create policy "public_read_product_variants"
on public.product_variants for select to anon, authenticated
using (
  exists (
    select 1 from public.products p
    where p.id = product_id
      and (p.show_in_store = true or (select public.is_owner()))
  )
);

create policy "public_read_shipping_zones"
on public.shipping_zones for select to anon, authenticated
using (show_in_store = true or (select public.is_owner()));

-- El comprador puede consultar solo cupones visibles y vigentes.
create policy "public_read_available_coupons"
on public.coupons for select to anon, authenticated
using (
  show_in_store = true
  and (starts_at is null or starts_at <= now())
  and (expires_at is null or expires_at > now())
  and (max_uses is null or uses_count < max_uses)
  or (select public.is_owner())
);

-- El owner puede leer su perfil. Solo el owner administra las tablas.
create policy "owner_read_profiles"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select public.is_owner()));

-- Políticas de administración para owner.
do $$
declare t text;
begin
  foreach t in array array[
    'store_settings','profiles','categories','products','product_images',
    'product_variants','shipping_zones','coupons','orders','order_items',
    'order_status_history','payment_proofs'
  ] loop
    execute format(
      'create policy "owner_manage_%1$s" on public.%1$I
       for all to authenticated
       using ((select public.is_owner()))
       with check ((select public.is_owner()))',
      t
    );
  end loop;
end $$;

-- Los pedidos, sus artículos, historial y comprobantes NO tienen lectura
-- pública. Las operaciones públicas se realizan mediante funciones RPC.
-- No se crea política anon/authenticated para leer pedidos.

-- ------------------------------------------------------------
-- 7. STORAGE: BUCKETS Y POLITICAS
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('productos', 'productos', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('logo', 'logo', true, 2097152, array['image/jpeg','image/png','image/webp','image/svg+xml']),
  ('qr', 'qr', true, 2097152, array['image/jpeg','image/png','image/webp']),
  ('comprobantes', 'comprobantes', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

-- Lectura pública solo de los buckets públicos.
create policy "public_read_product_media"
on storage.objects for select to anon, authenticated
using (bucket_id in ('productos','logo','qr'));

-- Solo owner puede subir/editar/eliminar contenido de tienda.
create policy "owner_insert_store_media"
on storage.objects for insert to authenticated
with check (
  bucket_id in ('productos','logo','qr','comprobantes')
  and (select public.is_owner())
);

create policy "owner_update_store_media"
on storage.objects for update to authenticated
using (
  bucket_id in ('productos','logo','qr','comprobantes')
  and (select public.is_owner())
)
with check (
  bucket_id in ('productos','logo','qr','comprobantes')
  and (select public.is_owner())
);

create policy "owner_delete_store_media"
on storage.objects for delete to authenticated
using (
  bucket_id in ('productos','logo','qr','comprobantes')
  and (select public.is_owner())
);

-- El comprador puede subir un comprobante a la carpeta cuyo nombre es
-- el UUID de un pedido existente. No puede leerlo ni reemplazarlo.
create policy "buyer_upload_order_proof"
on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'comprobantes'
  and (storage.foldername(name))[1] ~*
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and exists (
    select 1
    from public.orders o
    where o.id::text = (storage.foldername(name))[1]
      and o.status = 'por_confirmar_pago'
  )
);

-- ------------------------------------------------------------
-- 8. RPC: CREAR PEDIDO Y DESCONTAR CANTIDADES EN UNA TRANSACCION
-- ------------------------------------------------------------
create or replace function public.create_order(
  p_buyer_name text,
  p_buyer_phone text,
  p_buyer_email text,
  p_shipping_method text,
  p_shipping_city text,
  p_shipping_address text,
  p_items jsonb,
  p_coupon_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_order_code text;
  v_subtotal numeric(12,2) := 0;
  v_shipping_cost numeric(12,2) := 0;
  v_discount numeric(12,2) := 0;
  v_total numeric(12,2) := 0;
  v_coupon public.coupons%rowtype;
  v_has_coupon boolean := false;
  v_item jsonb;
  v_variant_id uuid;
  v_quantity integer;
  v_variant public.product_variants%rowtype;
  v_product public.products%rowtype;
  v_unit_price numeric(12,2);
  v_line_total numeric(12,2);
  v_coupon_id uuid := null;
  v_normalized_coupon text;
begin
  if nullif(trim(p_buyer_name), '') is null
     or nullif(trim(p_buyer_phone), '') is null then
    raise exception 'Debes indicar el nombre y teléfono del comprador.';
  end if;

  if p_shipping_method not in ('envio','recojo') then
    raise exception 'Método de entrega no válido.';
  end if;

  if jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'El carrito está vacío.';
  end if;

  if jsonb_array_length(p_items) > 50 then
    raise exception 'El pedido supera el máximo de 50 líneas.';
  end if;

  -- Bloquear variantes en orden estable para evitar ventas simultáneas
  -- de la misma cantidad disponible.
  for v_item in
    select value from jsonb_array_elements(p_items)
    order by (value->>'variant_id')
  loop
    v_variant_id := (v_item->>'variant_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;

    if v_quantity is null or v_quantity < 1 or v_quantity > 100 then
      raise exception 'Cantidad solicitada no válida.';
    end if;

    select * into v_variant
    from public.product_variants
    where id = v_variant_id
    for update;

    if not found then
      raise exception 'Una talla o color del carrito ya no está disponible.';
    end if;

    select * into v_product
    from public.products
    where id = v_variant.product_id;

    if not found or not v_product.show_in_store then
      raise exception 'Uno de los productos ya no está disponible.';
    end if;

    if v_variant.quantity_available < v_quantity then
      raise exception 'Cantidad disponible insuficiente para % (% - %).',
        v_product.name, v_variant.size, v_variant.color;
    end if;

    v_unit_price := coalesce(v_variant.optional_price, v_product.sale_price, v_product.price);
    v_line_total := v_unit_price * v_quantity;
    v_subtotal := v_subtotal + v_line_total;
  end loop;

  -- Calcular costo de envío desde la configuración guardada.
  if p_shipping_method = 'envio' then
    if nullif(trim(p_shipping_city), '') is null then
      raise exception 'Debes seleccionar una ciudad para el envío.';
    end if;

    select sz.cost into v_shipping_cost
    from public.shipping_zones sz
    where lower(trim(sz.city)) = lower(trim(p_shipping_city))
      and sz.show_in_store = true;

    if not found then
      raise exception 'No hay envío configurado para esa ciudad.';
    end if;

    if nullif(trim(p_shipping_address), '') is null then
      raise exception 'Debes indicar la dirección de entrega.';
    end if;
  else
    if not exists (
      select 1 from public.shipping_zones
      where show_in_store = true and store_pickup_available = true
    ) then
      raise exception 'El recojo en tienda no está disponible.';
    end if;
    v_shipping_cost := 0;
  end if;

  -- Validar y bloquear cupón para que no se exceda el máximo de usos.
  if nullif(trim(p_coupon_code), '') is not null then
    v_normalized_coupon := upper(trim(p_coupon_code));

    select * into v_coupon
    from public.coupons
    where upper(code) = v_normalized_coupon
      and show_in_store = true
    for update;

    if not found then
      raise exception 'El cupón no existe o no está disponible.';
    end if;

    if v_coupon.starts_at is not null and v_coupon.starts_at > now() then
      raise exception 'El cupón todavía no está vigente.';
    end if;

    if v_coupon.expires_at is not null and v_coupon.expires_at <= now() then
      raise exception 'El cupón ha vencido.';
    end if;

    if v_coupon.max_uses is not null and v_coupon.uses_count >= v_coupon.max_uses then
      raise exception 'El cupón alcanzó su límite de usos.';
    end if;

    if v_subtotal < v_coupon.minimum_purchase then
      raise exception 'El pedido no alcanza el mínimo para usar este cupón.';
    end if;

    if v_coupon.discount_type = 'porcentaje' then
      if v_coupon.discount_value > 100 then
        raise exception 'El porcentaje del cupón no puede superar 100.';
      end if;
      v_discount := round(v_subtotal * v_coupon.discount_value / 100, 2);
    else
      v_discount := least(v_coupon.discount_value, v_subtotal);
    end if;

    v_coupon_id := v_coupon.id;
    v_has_coupon := true;
  end if;

  v_total := greatest(0, v_subtotal - v_discount + v_shipping_cost);
  v_order_code := 'PED-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));

  insert into public.orders (
    code, buyer_name, buyer_phone, buyer_email,
    shipping_method, shipping_city, shipping_address,
    shipping_cost, subtotal, discount, total,
    coupon_id, coupon_code, status
  )
  values (
    v_order_code, trim(p_buyer_name), trim(p_buyer_phone), nullif(trim(p_buyer_email), ''),
    p_shipping_method,
    case when p_shipping_method = 'envio' then trim(p_shipping_city) else null end,
    case when p_shipping_method = 'envio' then trim(p_shipping_address) else null end,
    v_shipping_cost, v_subtotal, v_discount, v_total,
    v_coupon_id, case when v_has_coupon then v_normalized_coupon else null end,
    'por_confirmar_pago'
  )
  returning id into v_order_id;

  -- Insertar líneas y descontar cantidades dentro de la misma transacción.
  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_variant_id := (v_item->>'variant_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;

    select * into v_variant
    from public.product_variants
    where id = v_variant_id
    for update;

    select * into v_product
    from public.products
    where id = v_variant.product_id;

    v_unit_price := coalesce(v_variant.optional_price, v_product.sale_price, v_product.price);
    v_line_total := v_unit_price * v_quantity;

    update public.product_variants
    set quantity_available = quantity_available - v_quantity
    where id = v_variant_id;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name,
      size, color, quantity, unit_price, line_total
    )
    values (
      v_order_id, v_product.id, v_variant.id, v_product.name,
      v_variant.size, v_variant.color, v_quantity, v_unit_price, v_line_total
    );
  end loop;

  if v_has_coupon then
    update public.coupons
    set uses_count = uses_count + 1
    where id = v_coupon_id;
  end if;

  insert into public.order_status_history (
    order_id, previous_status, new_status, note, changed_by
  )
  values (
    v_order_id, null, 'por_confirmar_pago', 'Pedido creado por la tienda.', null
  );

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_code', v_order_code,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'shipping_cost', v_shipping_cost,
    'total', v_total,
    'status', 'por_confirmar_pago'
  );
end;
$$;

revoke all on function public.create_order(text,text,text,text,text,text,jsonb,text) from public;
grant execute on function public.create_order(text,text,text,text,text,text,jsonb,text) to anon, authenticated;

-- ------------------------------------------------------------
-- 9. RPC: CAMBIAR ESTADO Y DEVOLVER CANTIDADES AL CANCELAR
-- ------------------------------------------------------------
create or replace function public.update_order_status(
  p_order_id uuid,
  p_new_status public.app_order_status,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_item record;
  v_should_restore boolean := false;
begin
  if not (select public.is_owner()) then
    raise exception 'No tienes permiso para modificar pedidos.';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'No se encontró el pedido.';
  end if;

  if v_order.status = p_new_status then
    return;
  end if;

  if v_order.status in ('cancelado','entregado') then
    raise exception 'No se puede cambiar el estado de un pedido finalizado.';
  end if;

  if p_new_status = 'por_confirmar_pago' then
    raise exception 'No se puede regresar un pedido a Por confirmar pago.';
  end if;

  if p_new_status = 'pagado' and v_order.status <> 'por_confirmar_pago' then
    raise exception 'Solo se puede confirmar el pago de un pedido pendiente.';
  end if;

  if p_new_status = 'enviado' and v_order.status <> 'pagado' then
    raise exception 'Solo se puede enviar un pedido pagado.';
  end if;

  if p_new_status = 'entregado' and v_order.status <> 'enviado' then
    raise exception 'Solo se puede entregar un pedido enviado.';
  end if;

  if p_new_status = 'cancelado' then
    v_should_restore := true;
  end if;

  if v_should_restore then
    for v_item in
      select variant_id, quantity
      from public.order_items
      where order_id = p_order_id
    loop
      if v_item.variant_id is not null then
        update public.product_variants
        set quantity_available = quantity_available + v_item.quantity
        where id = v_item.variant_id;
      end if;
    end loop;

    -- Revertir el uso del cupón si se cancela el pedido.
    if v_order.coupon_id is not null then
      update public.coupons
      set uses_count = greatest(0, uses_count - 1)
      where id = v_order.coupon_id;
    end if;
  end if;

  update public.orders
  set status = p_new_status
  where id = p_order_id;

  insert into public.order_status_history (
    order_id, previous_status, new_status, note, changed_by
  )
  values (
    p_order_id, v_order.status, p_new_status, p_note, auth.uid()
  );
end;
$$;

revoke all on function public.update_order_status(uuid,public.app_order_status,text) from public;
grant execute on function public.update_order_status(uuid,public.app_order_status,text) to authenticated;

-- ------------------------------------------------------------
-- 10. SEED: DATOS DE EJEMPLO
-- ------------------------------------------------------------
insert into public.categories (name, slug, description)
values
  ('Poleras', 'poleras', 'Poleras para uso diario.'),
  ('Pantalones', 'pantalones', 'Pantalones y jeans.'),
  ('Chamarras', 'chamarras', 'Chamarras y abrigos.')
on conflict (slug) do nothing;

insert into public.products (
  category_id, name, description, price, sale_price, show_in_store
)
select c.id, x.name, x.description, x.price, x.sale_price, true
from (values
  ('poleras', 'Polera básica oversize', 'Polera cómoda de corte oversize.', 90.00::numeric, 75.00::numeric),
  ('pantalones', 'Jean clásico', 'Jean de corte recto para uso diario.', 180.00::numeric, null::numeric),
  ('chamarras', 'Chamarra urbana', 'Chamarra ligera de estilo urbano.', 250.00::numeric, 220.00::numeric)
) as x(category_slug, name, description, price, sale_price)
join public.categories c on c.slug = x.category_slug
where not exists (
  select 1 from public.products p where p.name = x.name
);

insert into public.shipping_zones (city, cost, store_pickup_available, show_in_store)
values
  ('La Paz', 15.00, true, true),
  ('El Alto', 10.00, true, true),
  ('Cochabamba', 25.00, false, true),
  ('Santa Cruz', 30.00, false, true)
on conflict (city) do nothing;

-- Las variantes se insertan para los productos de demostración.
insert into public.product_variants (product_id, size, color, quantity_available)
select p.id, v.size, v.color, v.quantity
from public.products p
cross join (values
  ('S', 'Negro', 8),
  ('M', 'Negro', 10),
  ('L', 'Negro', 6),
  ('M', 'Blanco', 5)
) as v(size, color, quantity)
where p.name = 'Polera básica oversize'
on conflict (product_id, size, color) do nothing;

insert into public.product_variants (product_id, size, color, quantity_available)
select p.id, v.size, v.color, v.quantity
from public.products p
cross join (values
  ('38', 'Azul', 4),
  ('40', 'Azul', 6),
  ('42', 'Azul', 5)
) as v(size, color, quantity)
where p.name = 'Jean clásico'
on conflict (product_id, size, color) do nothing;

insert into public.product_variants (product_id, size, color, quantity_available)
select p.id, v.size, v.color, v.quantity
from public.products p
cross join (values
  ('M', 'Beige', 3),
  ('L', 'Beige', 4),
  ('M', 'Negro', 5)
) as v(size, color, quantity)
where p.name = 'Chamarra urbana'
on conflict (product_id, size, color) do nothing;

insert into public.coupons (
  code, discount_type, discount_value, minimum_purchase, max_uses, show_in_store
)
values ('BIENVENIDA10', 'porcentaje', 10, 100, 100, true)
on conflict (code) do nothing;

-- ------------------------------------------------------------
-- 11. PRIVILEGIOS DE TABLAS
-- RLS decide qué filas puede consultar/modificar cada rol.
-- ------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.store_settings, public.categories, public.products,
  public.product_images, public.product_variants, public.shipping_zones,
  public.coupons to anon, authenticated;

grant select, insert, update, delete on public.profiles,
  public.store_settings, public.categories, public.products,
  public.product_images, public.product_variants, public.shipping_zones,
  public.coupons, public.orders, public.order_items,
  public.order_status_history, public.payment_proofs to authenticated;

commit;

-- ------------------------------------------------------------
-- 12. CREAR PERFIL OWNER
-- Después de crear el usuario en Authentication > Users, ejecutar:
--
-- insert into public.profiles (id, full_name, role)
-- select id, 'Nombre del propietario', 'owner'
-- from auth.users
-- where email = 'TU_CORREO_DE_ADMIN';
--
-- No habilites registro público de perfiles ni permitas que el
-- comprador inserte perfiles.
-- ------------------------------------------------------------


-- ------------------------------------------------------------
-- 13. AJUSTES DE STORAGE Y REGISTRO DE COMPROBANTES
-- ------------------------------------------------------------

-- La política de lectura privada permite al owner revisar comprobantes.
create policy "owner_read_payment_proofs_storage"
on storage.objects for select to authenticated
using (
  bucket_id = 'comprobantes'
  and (select public.is_owner())
);

-- Función auxiliar SECURITY DEFINER para validar la carpeta del pedido
-- sin conceder al comprador lectura directa de la tabla orders.
create or replace function public.order_accepts_proof(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.orders o
    where o.id = p_order_id
      and o.status = 'por_confirmar_pago'
  );
$$;

revoke all on function public.order_accepts_proof(uuid) from public;
grant execute on function public.order_accepts_proof(uuid) to anon, authenticated;

drop policy if exists "buyer_upload_order_proof" on storage.objects;

create policy "buyer_upload_order_proof"
on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'comprobantes'
  and (storage.foldername(name))[1] ~*
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and public.order_accepts_proof(((storage.foldername(name))[1])::uuid)
);

-- Tras subir el archivo a comprobantes/<order_uuid>/<nombre_archivo>,
-- la tienda llama esta función para asociarlo al pedido.
create or replace function public.register_payment_proof(
  p_order_id uuid,
  p_file_path text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_proof_id uuid;
  v_folder text;
begin
  if p_file_path is null or length(trim(p_file_path)) = 0 then
    raise exception 'La ruta del comprobante es obligatoria.';
  end if;

  v_folder := split_part(trim(p_file_path), '/', 1);

  if v_folder <> p_order_id::text then
    raise exception 'La ruta del archivo no corresponde al pedido.';
  end if;

  if split_part(trim(p_file_path), '/', 2) = '' then
    raise exception 'Nombre de archivo no válido.';
  end if;

  if not public.order_accepts_proof(p_order_id) then
    raise exception 'El pedido no existe o ya no acepta comprobantes.';
  end if;

  insert into public.payment_proofs (order_id, file_path)
  values (p_order_id, trim(p_file_path))
  returning id into v_proof_id;

  return v_proof_id;
end;
$$;

revoke all on function public.register_payment_proof(uuid,text) from public;
grant execute on function public.register_payment_proof(uuid,text) to anon, authenticated;
