begin;

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- Supports Admin pagination across active and archived catalogue rows.
create index if not exists products_created_at_desc_idx
  on public.products (created_at desc);
create index if not exists products_category_created_at_idx
  on public.products (category, created_at desc);

do $$
declare
  trigram_schema text;
begin
  select n.nspname into trigram_schema
  from pg_extension e
  join pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'pg_trgm';

  if trigram_schema is null then
    raise exception 'pg_trgm extension is required for product search indexes';
  end if;

  execute format(
    'create index if not exists products_name_trgm_idx on public.products using gin (name %I.gin_trgm_ops)',
    trigram_schema
  );
  execute format(
    'create index if not exists products_description_trgm_idx on public.products using gin (description %I.gin_trgm_ops)',
    trigram_schema
  );
end;
$$;

commit;
