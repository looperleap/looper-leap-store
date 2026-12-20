-- Add the computed discount flag to the public catalogue projection.
-- CREATE OR REPLACE VIEW appends one column and preserves existing columns,
-- grants, ownership and the security_invoker/security_barrier view options.
-- No product rows or table schema are changed.
create or replace view public.storefront_products
with (security_invoker = true, security_barrier = true)
as
select
  id, name, slug, category, description, mrp, sale_price, sizes,
  image_url, image_urls, is_featured, is_active, created_at,
  fabric_details, care_instructions,
  (sale_price > 0 and sale_price < mrp) as is_on_sale
from public.products;

comment on column public.storefront_products.is_on_sale is
  'Computed flag indicating sale_price is positive and lower than mrp.';
