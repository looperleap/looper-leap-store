-- LOOPER LEAP size-wise inventory with atomic checkout stock deduction.
-- NULL stock_by_size preserves legacy aggregate-stock behaviour until admin configures sizes.
alter table public.products
  add column if not exists stock_by_size jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'products_stock_by_size_object'
  ) then
    alter table public.products
      add constraint products_stock_by_size_object
      check (stock_by_size is null or jsonb_typeof(stock_by_size) = 'object') not valid;
  end if;
end $$;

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
begin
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

    select * into v_product
      from public.products
      where id = v_id and is_active = true
      for update;

    if not found then
      raise exception 'A product is no longer available';
    end if;

    if array_length(v_product.sizes, 1) is not null
       and not (v_size = any(v_product.sizes)) then
      raise exception '%: selected size is unavailable', v_product.name;
    end if;

    if v_product.stock_by_size is not null then
      v_current := coalesce((v_product.stock_by_size->>v_size)::integer, 0);
      if v_current < v_qty then
        raise exception '% size % has only % left', v_product.name, v_size, v_current;
      end if;
      update public.products
        set stock_by_size = jsonb_set(stock_by_size, array[v_size], to_jsonb(v_current - v_qty), true),
            stock_qty = greatest(0, stock_qty - v_qty)
        where id = v_id;
    else
      if v_product.stock_qty < v_qty then
        raise exception '% has only % items left', v_product.name, v_product.stock_qty;
      end if;
      update public.products set stock_qty = stock_qty - v_qty where id = v_id;
    end if;
    v_items := v_items || jsonb_build_array(v_item);
  end loop;

  insert into public.orders (
    user_id, customer_name, email, phone, address, city, state, pincode,
    items, total_amount, payment_method, status
  ) values (
    (p_order->>'user_id')::uuid,
    p_order->>'customer_name', coalesce(p_order->>'email',''),
    p_order->>'phone', p_order->>'address', p_order->>'city',
    p_order->>'state', p_order->>'pincode', v_items,
    (p_order->>'total_amount')::numeric, 'COD', 'Placed'
  )
  returning * into v_order;

  return to_jsonb(v_order);
end;
$$;

revoke all on function public.place_order_with_stock(jsonb) from public, anon, authenticated;
grant execute on function public.place_order_with_stock(jsonb) to service_role;
