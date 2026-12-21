-- Expose only boolean stock availability to the public storefront.
-- Raw stock quantities and stock_by_size remain private to server-side roles.
begin;

-- Supports the bounded low-stock summary in the Admin catalogue.
create index if not exists products_active_stock_qty_idx
  on public.products (stock_qty)
  where is_active = true;

create or replace function public.get_storefront_product_availability(p_product_ids uuid[])
returns table (
  product_id uuid,
  in_stock boolean,
  size_availability jsonb
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if p_product_ids is null
     or cardinality(p_product_ids) < 1
     or cardinality(p_product_ids) > 48 then
    raise exception 'Product availability request must contain between 1 and 48 IDs';
  end if;

  return query
  select
    p.id,
    case
      when p.stock_by_size is not null and p.stock_by_size <> '{}'::jsonb then
        exists (
          select 1
          from unnest(coalesce(p.sizes, array[]::text[])) as size_rows(size_value)
          where case
            when coalesce(p.stock_by_size ->> size_rows.size_value, '') ~ '^[0-9]+
              then (p.stock_by_size ->> size_rows.size_value)::integer > 0
            else false
          end
        )
      else coalesce(p.stock_qty, 0) > 0
    end as in_stock,
    case
      when p.stock_by_size is not null and p.stock_by_size <> '{}'::jsonb then
        coalesce((
          select jsonb_object_agg(
            size_rows.size_value,
            case
              when coalesce(p.stock_by_size ->> size_rows.size_value, '') ~ '^[0-9]+$'
                then (p.stock_by_size ->> size_rows.size_value)::integer > 0
              else false
            end
          )
          from unnest(coalesce(p.sizes, array[]::text[])) as size_rows(size_value)
        ), '{}'::jsonb)
      else null
    end as size_availability
  from public.products p
  where p.id = any(p_product_ids)
    and p.is_active is true
    and p.category = any(array['Baby', 'Kids', 'Boys', 'Girls', 'Maternity']::text[]);
end;
$function$;

revoke all on function public.get_storefront_product_availability(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.get_storefront_product_availability(uuid[]) to anon, authenticated, service_role;

comment on function public.get_storefront_product_availability(uuid[]) is
  'Returns only boolean availability for active India storefront products; never returns stock quantities.';

commit;

              and (length(p.stock_by_size ->> size_rows.size_value) < 10
                or (length(p.stock_by_size ->> size_rows.size_value) = 10
                  and p.stock_by_size ->> size_rows.size_value <= '2147483647'))
              then (p.stock_by_size ->> size_rows.size_value)::integer > 0
            else false
          end
        )
      else coalesce(p.stock_qty, 0) > 0
    end as in_stock,
    case
      when p.stock_by_size is not null and p.stock_by_size <> '{}'::jsonb then
        coalesce((
          select jsonb_object_agg(
            size_rows.size_value,
            case
              when coalesce(p.stock_by_size ->> size_rows.size_value, '') ~ '^[0-9]+
                then (p.stock_by_size ->> size_rows.size_value)::integer > 0
              else false
            end
          )
          from unnest(coalesce(p.sizes, array[]::text[])) as size_rows(size_value)
        ), '{}'::jsonb)
      else null
    end as size_availability
  from public.products p
  where p.id = any(p_product_ids)
    and p.is_active is true
    and p.category = any(array['Baby', 'Kids', 'Boys', 'Girls', 'Maternity']::text[]);
end;
$function$;

revoke all on function public.get_storefront_product_availability(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.get_storefront_product_availability(uuid[]) to anon, authenticated, service_role;

comment on function public.get_storefront_product_availability(uuid[]) is
  'Returns only boolean availability for active India storefront products; never returns stock quantities.';

commit;

              and (length(p.stock_by_size ->> size_rows.size_value) < 10
                or (length(p.stock_by_size ->> size_rows.size_value) = 10
                  and p.stock_by_size ->> size_rows.size_value <= '2147483647'))
                then (p.stock_by_size ->> size_rows.size_value)::integer > 0
              else false
            end
          )
          from unnest(coalesce(p.sizes, array[]::text[])) as size_rows(size_value)
        ), '{}'::jsonb)
      else null
    end as size_availability
  from public.products p
  where p.id = any(p_product_ids)
    and p.is_active is true
    and p.category = any(array['Baby', 'Kids', 'Boys', 'Girls', 'Maternity']::text[]);
end;
$function$;

revoke all on function public.get_storefront_product_availability(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.get_storefront_product_availability(uuid[]) to anon, authenticated, service_role;

comment on function public.get_storefront_product_availability(uuid[]) is
  'Returns only boolean availability for active India storefront products; never returns stock quantities.';

commit;
