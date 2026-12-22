-- Durable COD checkout idempotency.
-- Additive only: preserves all existing orders and inventory; no data rewrite.
-- Apply to disposable test databases first. Staging/Production application requires separate approval.

begin;

create table if not exists public.cod_checkout_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  idempotency_key uuid not null,
  request_fingerprint text not null,
  order_id uuid references public.orders(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create index if not exists cod_checkout_requests_order_id_idx
  on public.cod_checkout_requests(order_id)
  where order_id is not null;

alter table public.cod_checkout_requests enable row level security;
revoke all on public.cod_checkout_requests from public, anon, authenticated;
grant select, insert, update, delete on public.cod_checkout_requests to service_role;

create or replace function public.place_cod_order_idempotent(
  p_order jsonb,
  p_idempotency_key uuid
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_user_id uuid := nullif(p_order->>'user_id','')::uuid;
  v_fingerprint text;
  v_request public.cod_checkout_requests%rowtype;
  v_order jsonb;
  v_order_id uuid;
  v_coupon_code text := nullif(upper(trim(coalesce(p_order->>'coupon_code',''))),'');
begin
  if v_user_id is null or p_idempotency_key is null then
    raise exception 'Invalid COD idempotency request';
  end if;
  if coalesce(p_order->>'payment_method','COD') <> 'COD' then
    raise exception 'Only COD orders are accepted by this function';
  end if;

  -- Fingerprint stable customer intent, not catalogue-derived names/prices/totals.
  -- A lost-response retry must still replay the original order if a product price
  -- changes between the first request and the retry. The API re-reads prices
  -- server-side before reaching this function; these fields are never trusted
  -- from the browser as financial values.
  v_fingerprint := encode(extensions.digest(
    jsonb_build_object(
      'user_id', v_user_id,
      'customer_name', p_order->'customer_name',
      'email', p_order->'email',
      'phone', p_order->'phone',
      'address', p_order->'address',
      'city', p_order->'city',
      'state', p_order->'state',
      'pincode', p_order->'pincode',
      'payment_method', p_order->'payment_method',
      'coupon_code', p_order->'coupon_code',
      'items', coalesce((
        select jsonb_agg(
          jsonb_build_object('id', item->'id', 'size', item->'size', 'quantity', item->'quantity')
          order by item_position
        )
        from jsonb_array_elements(coalesce(p_order->'items','[]'::jsonb))
          with ordinality as requested(item,item_position)
      ), '[]'::jsonb)
    )::text,
    'sha256'
  ), 'hex');

  insert into public.cod_checkout_requests(user_id,idempotency_key,request_fingerprint)
  values (v_user_id,p_idempotency_key,v_fingerprint)
  on conflict (user_id,idempotency_key) do nothing;

  -- A concurrent retry waits here for the first transaction, then observes its
  -- committed order_id. If the first transaction fails, its claim rolls back.
  select * into v_request
    from public.cod_checkout_requests
    where user_id=v_user_id and idempotency_key=p_idempotency_key
    for update;

  if not found then
    raise exception 'COD idempotency claim could not be acquired';
  end if;
  if v_request.request_fingerprint is distinct from v_fingerprint then
    raise exception 'Checkout details changed. Start a new checkout attempt.';
  end if;

  if v_request.order_id is not null then
    select to_jsonb(o) into v_order
      from public.orders o where o.id=v_request.order_id;
    if v_order is null then
      raise exception 'Previously created COD order is unavailable; support review required';
    end if;
    return jsonb_build_object('order',v_order,'replayed',true);
  end if;

  if v_coupon_code is not null then
    v_order := public.place_order_with_stock_and_coupon(p_order,v_coupon_code);
  else
    v_order := public.place_order_with_stock(p_order);
  end if;

  v_order_id := nullif(v_order->>'id','')::uuid;
  if v_order_id is null then
    raise exception 'COD order creation returned no order identifier';
  end if;

  update public.cod_checkout_requests
    set order_id=v_order_id
    where user_id=v_user_id and idempotency_key=p_idempotency_key;

  return jsonb_build_object('order',v_order,'replayed',false);
end;
$function$;

revoke all on function public.place_cod_order_idempotent(jsonb,uuid) from public, anon, authenticated;
grant execute on function public.place_cod_order_idempotent(jsonb,uuid) to service_role;

commit;
