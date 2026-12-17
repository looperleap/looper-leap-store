-- Project 7: shipment and customer tracking metadata.
-- Source migration only. Review and apply separately in Supabase.
alter table public.orders
  add column if not exists carrier_name text,
  add column if not exists tracking_url text,
  add column if not exists estimated_delivery date,
  add column if not exists shipped_at timestamptz,
  add column if not exists delivered_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_tracking_url_https'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_tracking_url_https
      check (tracking_url is null or tracking_url ~ '^https://[^[:space:]]+$') not valid;
  end if;
end $$;

comment on column public.orders.carrier_name is 'Courier or shipping carrier entered by an authorized store administrator.';
comment on column public.orders.tracking_url is 'HTTPS tracking page supplied by the carrier.';
comment on column public.orders.estimated_delivery is 'Seller-entered estimated delivery date; not a carrier-guaranteed ETA.';
