-- Stage 11: customer order cancellation with transactional inventory restoration.
-- Source only. Do not execute against Production without the required backup and explicit approval.
create or replace function public.cancel_order_and_restore_stock(
  p_order_id uuid,
  p_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_order public.orders%rowtype;
  v_item jsonb;
  v_product public.products%rowtype;
  v_size text;
  v_qty integer;
  v_stock integer;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if p_user_id is not null and v_order.user_id is distinct from p_user_id then
    raise exception 'Order not found';
  end if;
  if v_order.status = 'Cancelled' then raise exception 'Order is already cancelled'; end if;
  if v_order.status not in ('Placed', 'Confirmed', 'Processing', 'Packed') then
    raise exception 'Order cannot be cancelled after dispatch';
  end if;

  -- Online orders must not be cancelled by restoring stock alone: the captured
  -- payment requires a separately verified refund settlement, which this phase
  -- does not execute. Keep these orders in manual support review.
  if upper(coalesce(v_order.payment_method, '')) = 'ONLINE'
     or upper(coalesce(v_order.payment_status, '')) = 'PAID' then
    raise exception 'Online payment cancellation requires verified refund settlement; contact support';
  end if;

  for v_item in select value from jsonb_array_elements(coalesce(v_order.items, '[]'::jsonb))
  loop
    v_size := coalesce(v_item->>'size', '');
    v_qty := greatest(0, coalesce((v_item->>'quantity')::integer, 0));
    if v_qty = 0 then continue; end if;
    select * into v_product from public.products where id = (v_item->>'id')::uuid for update;
    if not found then raise exception 'A product linked to this order no longer exists; manual stock reconciliation is required'; end if;

    if v_product.stock_by_size is not null and v_size <> '' then
      v_stock := coalesce((v_product.stock_by_size->>v_size)::integer, 0);
      update public.products
        set stock_by_size = jsonb_set(stock_by_size, array[v_size], to_jsonb(v_stock + v_qty), true),
            stock_qty = coalesce(stock_qty, 0) + v_qty
        where id = v_product.id;
    else
      update public.products set stock_qty = coalesce(stock_qty, 0) + v_qty where id = v_product.id;
    end if;
  end loop;

  update public.orders set status = 'Cancelled'
    where id = p_order_id and status = v_order.status returning * into v_order;
  return jsonb_build_object('id', v_order.id, 'status', v_order.status);
end;
$function$;

revoke all on function public.cancel_order_and_restore_stock(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cancel_order_and_restore_stock(uuid, uuid) to service_role;
