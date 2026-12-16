-- Restrict direct public catalogue reads to non-sensitive product fields.
-- RLS controls which rows are visible; column grants control which fields are visible.
-- The service_role retains its existing privileges for trusted server-side APIs.
do $$
declare
  safe_columns text;
begin
  select string_agg(format('%I', column_name), ', ' order by ordinal_position)
    into safe_columns
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'products'
    and column_name = any (array[
      'id',
      'name',
      'slug',
      'category',
      'description',
      'mrp',
      'sale_price',
      'sizes',
      'image_url',
      'image_urls',
      'is_featured',
      'is_active',
      'created_at',
      'country_pricing',
      'fabric_details',
      'care_instructions'
    ]);

  if safe_columns is null then
    raise exception 'No approved public catalogue columns found on public.products';
  end if;

  revoke all privileges on table public.products from public, anon, authenticated;
  execute format(
    'grant select (%s) on table public.products to anon, authenticated',
    safe_columns
  );
end
$$;

-- Keep the active-product row policy from the security-hardening migration.
-- Do not grant direct client INSERT, UPDATE, or DELETE access.
