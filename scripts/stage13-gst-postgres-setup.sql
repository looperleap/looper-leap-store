create extension if not exists pgcrypto;
do $roles$
begin
  if not exists (select 1 from pg_roles where rolname='anon') then execute 'create role anon nologin'; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then execute 'create role authenticated nologin'; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then execute 'create role service_role nologin'; end if;
end
$roles$;

create table public.products (id uuid primary key);
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  status text not null,
  discount_amount numeric(12,2) not null default 0,
  items jsonb not null,
  total_amount numeric(12,2) not null,
  payment_method text,
  payment_status text,
  customer_name text,
  email text,
  phone text,
  address text,
  city text,
  state text,
  pincode text,
  created_at timestamptz not null default now()
);
