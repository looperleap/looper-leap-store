-- Extend the public storefront projection with non-sensitive apparel attributes.
-- Existing column order is preserved; new fields are appended for CREATE OR REPLACE VIEW compatibility.
begin;
create or replace view public.storefront_products
with (security_invoker = true, security_barrier = true)
as
select
  id, name, slug, category, description, mrp, sale_price, sizes,
  image_url, image_urls, is_featured, is_active, created_at,
  fabric_details, care_instructions,
  (sale_price > 0 and sale_price < mrp) as is_on_sale,
  color, gender, age_group, item_group_id, product_type, google_product_category
from public.products;
revoke all on public.storefront_products from public, anon, authenticated;
grant select on public.storefront_products to anon, authenticated;
commit;
