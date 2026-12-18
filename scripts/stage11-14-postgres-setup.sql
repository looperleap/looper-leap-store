create extension if not exists pgcrypto;
do $roles$
begin
  if not exists (select 1 from pg_roles where rolname='anon') then execute 'create role anon nologin'; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then execute 'create role authenticated nologin'; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then execute 'create role service_role nologin'; end if;
end
$roles$;
do $roles$
begin
  if not exists (select 1 from pg_roles where rolname='anon') then execute 'create role anon nologin'; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then execute 'create role authenticated nologin'; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then execute 'create role service_role nologin'; end if;
end
$roles$;

create table public.products (
  id uuid primary key,
  name text not null,
  slug text not null unique,
  category text,
  description text,
  mrp numeric(12,2) not null default 0,
  sale_price numeric(12,2) not null default 0,
  stock_qty integer not null default 0,
  sizes text[] not null default '{}',
  image_url text,
  is_active boolean not null default true,
  stock_by_size jsonb
);
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  customer_name text,
  email text,
  phone text,
  address text,
  city text,
  state text,
  pincode text,
  items jsonb not null,
  total_amount numeric(12,2) not null,
  payment_method text,
  payment_status text,
  status text not null default 'Placed',
  coupon_code text,
  discount_amount numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);
create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null,
  discount_value numeric(12,2) not null,
  min_order numeric(12,2) not null default 0,
  active boolean not null default true,
  expires_at timestamptz
);
create table public.order_returns (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id),
  customer_phone text,
  reason text,
  status text default 'Requested',
  created_at timestamptz not null default now()
);
