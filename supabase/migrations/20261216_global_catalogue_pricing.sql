-- LOOPER LEAP country-specific catalogue pricing and product information.
-- Safe additive migration. Apply only after reviewing and approving it in Supabase.
alter table public.products
  add column if not exists country_pricing jsonb not null default '{}'::jsonb,
  add column if not exists fabric_details text,
  add column if not exists care_instructions text;

-- The security migration revokes broad table SELECT. Explicitly grant the
-- newly-added, non-sensitive global catalogue fields to storefront roles.
grant select (country_pricing, fabric_details, care_instructions)
  on table public.products to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'products_country_pricing_object'
  ) then
    alter table public.products
      add constraint products_country_pricing_object
      check (jsonb_typeof(country_pricing) = 'object') not valid;
  end if;
end $$;

comment on column public.products.country_pricing is
  'Country-specific retail prices and sale availability. Keys: IN, AE, SA. Example: {"AE":{"mrp":99,"sale_price":79,"enabled":true}}.';
