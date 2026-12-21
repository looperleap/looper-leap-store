-- Additive Google Merchant apparel attributes. Do not apply until separately approved.
begin;
alter table public.products
  add column if not exists color text,
  add column if not exists gender text,
  add column if not exists age_group text,
  add column if not exists item_group_id text,
  add column if not exists product_type text,
  add column if not exists google_product_category text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_merchant_gender_check'
      and conrelid = 'public.products'::regclass) then
    alter table public.products add constraint products_merchant_gender_check check (gender is null or gender in ('male','female','unisex')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_merchant_age_group_check'
      and conrelid = 'public.products'::regclass) then
    alter table public.products add constraint products_merchant_age_group_check check (age_group is null or age_group in ('newborn','infant','toddler','kids','adult')) not valid;
  end if;
end $$;
grant select (color, gender, age_group, item_group_id, product_type, google_product_category) on public.products to anon, authenticated;
commit;
