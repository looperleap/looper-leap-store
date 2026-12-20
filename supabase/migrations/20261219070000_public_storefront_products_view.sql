-- Public catalogue projection for anonymous storefront reads.
-- Keep internal pricing/inventory columns out of the public API surface.
-- security_invoker preserves the underlying products RLS policies.
create or replace view public.storefront_products
with (security_invoker = true, security_barrier = true)
as
select
  id, name, slug, category, description, mrp, sale_price, sizes,
  image_url, image_urls, is_featured, is_active, created_at,
  fabric_details, care_instructions,
  (sale_price > 0 and sale_price < mrp) as is_on_sale
from public.products;

revoke all on public.storefront_products from public, anon, authenticated;
grant select on public.storefront_products to anon, authenticated;

comment on view public.storefront_products is
  'India storefront public product projection; excludes country pricing and stock quantities and enforces products RLS as invoker.';
