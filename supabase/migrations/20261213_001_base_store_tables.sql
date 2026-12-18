-- LOOPER LEAP base store schema.
-- Additive and rerunnable: this migration never drops tables or records.
-- Review the target project's existing schema before applying. CREATE TABLE IF
-- NOT EXISTS does not repair an existing table whose columns differ.

begin;

create extension if not exists "pgcrypto";

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  category text,
  description text,
  mrp numeric(10,2) not null default 0,
  sale_price numeric(10,2) not null default 0,
  stock_qty integer not null default 0,
  sizes text[] default '{}',
  image_url text,
  is_featured boolean default false,
  is_active boolean default true,
  created_at timestamptz default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  email text,
  phone text not null,
  address text not null,
  city text,
  state text,
  pincode text not null,
  payment_method text default 'COD',
  total_amount numeric(10,2) not null,
  status text default 'Placed',
  items jsonb not null,
  tracking_number text,
  created_at timestamptz default now()
);

create table if not exists public.order_returns (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id),
  customer_phone text,
  reason text,
  status text default 'Requested',
  created_at timestamptz default now()
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  discount_type text not null check (discount_type in ('percent', 'flat')),
  discount_value numeric(10,2) not null,
  min_order numeric(10,2) default 0,
  active boolean default true,
  expires_at timestamptz
);

-- Storefront listing, order tracking, and admin order/return views.
create index if not exists products_active_created_at_idx
  on public.products (created_at desc)
  where is_active = true;

create index if not exists products_category_active_created_at_idx
  on public.products (category, created_at desc)
  where is_active = true;

create index if not exists orders_created_at_idx
  on public.orders (created_at desc);

create index if not exists orders_phone_created_at_idx
  on public.orders (phone, created_at desc);

create index if not exists order_returns_created_at_idx
  on public.order_returns (created_at desc);

create index if not exists order_returns_order_id_idx
  on public.order_returns (order_id);

create index if not exists coupons_active_idx
  on public.coupons (active);

-- The current application accesses these tables through its server-side
-- SUPABASE_SERVICE_ROLE_KEY client. Do not grant browser roles direct access.
do $migration$
declare
  table_name text;
  policy_name text;
begin
  foreach table_name in array array['products', 'orders', 'order_returns', 'coupons'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all privileges on table public.%I from public, anon, authenticated', table_name);
    execute format('grant select, insert, update, delete on table public.%I to service_role', table_name);

    policy_name := table_name || '_service_role_all';
    if not exists (
      select 1
      from pg_policies
      where schemaname = 'public'
        and tablename = table_name
        and policyname = policy_name
    ) then
      execute format(
        'create policy %I on public.%I for all to service_role using (true) with check (true)',
        policy_name,
        table_name
      );
    end if;
  end loop;
end;
$migration$;

commit;
