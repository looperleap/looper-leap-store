-- Project 5: Razorpay payment metadata and paid-order creation.
-- Source migration only. Do not run until the gateway account and env vars are configured.
alter table public.orders
  add column if not exists payment_status text not null default 'Pending',
  add column if not exists payment_provider text,
  add column if not exists gateway_order_id text,
  add column if not exists gateway_payment_id text,
  add column if not exists gateway_signature text;

create unique index if not exists orders_gateway_order_id_unique
  on public.orders (gateway_order_id)
  where gateway_order_id is not null;

create unique index if not exists orders_gateway_payment_id_unique
  on public.orders (gateway_payment_id)
  where gateway_payment_id is not null;

create or replace function public.place_order_with_stock(p_order jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_product public.products%rowtype;
  v_size text;
  v_qty integer;
  v_current integer;
  v_items jsonb := '[]'::jsonb;
  v_order public.orders%rowtype;
  v_id uuid;
  v_payment_method text := coalesce(p_order->>'payment_method', 'COD');
  v_payment_status text := coalesce(p_order->>'payment_status', 'Pending');
begin
  if v_payment_method not in ('COD', 'ONLINE') then
    raise exception 'Invalid payment method';
  end if;
  if v_payment_method = 'ONLINE' and (
    v_payment_status <> 'Paid'
    or coalesce(p_order->>'payment_provider','') <> 'RAZORPAY'
    or coalesce(p_order->>'gateway_order_id','') = ''
    or coalesce(p_order->>'gateway_payment_id','') = ''
    or coalesce(p_order->>'gateway_signature','') = ''
  ) then
    raise exception 'Online payment must be verified before order creation';
  end if;

  if v_payment_method = 'ONLINE' then
    select * into v_order from public.orders
      where gateway_order_id = p_order->>'gateway_order_id'
      for update;
    if found then return to_jsonb(v_order); end if;
  end if;

  if jsonb_typeof(p_order->'items') <> 'array' then
    raise exception 'Invalid order items';
  end if;

  for v_item in select value from jsonb_array_elements(p_order->'items')
  loop
    v_id := (v_item->>'id')::uuid;
    v_size := coalesce(v_item->>'size', '');
    v_qty := (v_item->>'quantity')::integer;
    if v_qty < 1 or v_qty > 20 or v_size = '' then
      raise exception 'Invalid item quantity or size';
    end if;

    select * into v_product from public.products
      where id = v_id and is_active = true for update;
    if not found then raise exception 'A product is no longer available'; end if;

    if array_length(v_product.sizes, 1) is not null
       and not (v_size = any(v_product.sizes)) then
      raise exception '%: selected size is unavailable', v_product.name;
    end if;

    if v_product.stock_by_size is not null then
      v_current := coalesce((v_product.stock_by_size->>v_size)::integer, 0);
      if v_current < v_qty then raise exception '% size % has only % left', v_product.name, v_size, v_current; end if;
      update public.products
        set stock_by_size = jsonb_set(stock_by_size, array[v_size], to_jsonb(v_current - v_qty), true),
            stock_qty = greatest(0, stock_qty - v_qty)
        where id = v_id;
    else
      if v_product.stock_qty < v_qty then raise exception '% has only % items left', v_product.name, v_product.stock_qty; end if;
      update public.products set stock_qty = stock_qty - v_qty where id = v_id;
    end if;
    v_items := v_items || jsonb_build_array(v_item);
  end loop;

  insert into public.orders (
    user_id, customer_name, email, phone, address, city, state, pincode,
    items, total_amount, payment_method, status, payment_status, payment_provider,
    gateway_order_id, gateway_payment_id, gateway_signature
  ) values (
    (p_order->>'user_id')::uuid, p_order->>'customer_name', coalesce(p_order->>'email',''),
    p_order->>'phone', p_order->>'address', p_order->>'city', p_order->>'state',
    p_order->>'pincode', v_items, (p_order->>'total_amount')::numeric,
    v_payment_method, 'Placed', v_payment_status,
    nullif(p_order->>'payment_provider',''), nullif(p_order->>'gateway_order_id',''),
    nullif(p_order->>'gateway_payment_id',''), nullif(p_order->>'gateway_signature','')
  ) returning * into v_order;

  return to_jsonb(v_order);
end;
$$;

revoke all on function public.place_order_with_stock(jsonb) from public, anon, authenticated;
grant execute on function public.place_order_with_stock(jsonb) to service_role;
