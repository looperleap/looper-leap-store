-- LOOPER LEAP security hardening (safe to apply once; idempotent)
-- Public storefront can read active catalogue rows only.
alter table public.orders
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists products_active_category_created_idx
  on public.products (category, created_at desc) where is_active = true;
create index if not exists orders_user_created_idx
  on public.orders (user_id, created_at desc);
create index if not exists orders_phone_created_idx
  on public.orders (phone, created_at desc);

-- Basic data integrity protections.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_stock_qty_nonnegative') then
    alter table public.products add constraint products_stock_qty_nonnegative check (stock_qty >= 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_prices_nonnegative') then
    alter table public.products add constraint products_prices_nonnegative check (mrp >= 0 and sale_price >= 0) not valid;
  end if;
end $$;

alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_returns enable row level security;
alter table public.coupons enable row level security;

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products"
  on public.products for select to anon, authenticated
  using (is_active = true);

drop policy if exists "Customers can read their own orders" on public.orders;
create policy "Customers can read their own orders"
  on public.orders for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Public can read active coupons" on public.coupons;
create policy "Public can read active coupons"
  on public.coupons for select to anon, authenticated
  using (active = true and (expires_at is null or expires_at > now()));

-- No direct client INSERT/UPDATE/DELETE policies are created for orders,
-- products, returns, or coupons. Mutations must go through validated server APIs.
-- Product image bucket remains public-read; uploads/deletes stay server-only via service role.
