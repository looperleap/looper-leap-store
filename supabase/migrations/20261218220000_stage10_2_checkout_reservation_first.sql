-- Stage 10.2: reserve inventory and claim a checkout key BEFORE creating a Razorpay order.
-- Source only. Do not apply to Production without separate approval and a verified backup.

alter table public.payment_checkout_keys
  add column if not exists gateway_order_status text not null default 'Failed'
    check (gateway_order_status in ('Creating','Ready','Failed')),
  add column if not exists creation_started_at timestamptz,
  add column if not exists reservation_token text,
  add column if not exists request_fingerprint text;

update public.payment_checkout_keys
set gateway_order_status = case when gateway_order_id is null then 'Failed' else 'Ready' end
where gateway_order_status is null or
  (gateway_order_status = 'Failed' and gateway_order_id is not null);

create or replace function public.release_payment_checkout_reservation(
  p_user_id uuid, p_checkout_key text, p_reservation_token text
) returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $function$
declare
  v_key public.payment_checkout_keys%rowtype;
  v_intent public.payment_intents%rowtype;
  v_item jsonb; v_product public.products%rowtype;
  v_size text; v_qty integer; v_stock integer;
begin
  select * into v_key from public.payment_checkout_keys
    where user_id=p_user_id and checkout_key=p_checkout_key for update;
  if not found or v_key.gateway_order_status <> 'Creating'
     or v_key.reservation_token is distinct from p_reservation_token then
    return false;
  end if;
  select * into v_intent from public.payment_intents
    where gateway_order_id=p_reservation_token for update;
  if found and v_intent.status='Reserved' then
    for v_item in select value from jsonb_array_elements(coalesce(v_intent.items,'[]'::jsonb))
    loop
      v_size := coalesce(v_item->>'size','');
      v_qty := greatest(0,coalesce((v_item->>'quantity')::integer,0));
      if v_qty=0 then continue; end if;
      select * into v_product from public.products where id=(v_item->>'id')::uuid for update;
      if not found then raise exception 'Reserved product missing; inventory reconciliation required'; end if;
      if v_product.stock_by_size is not null and v_size <> '' then
        v_stock := coalesce((v_product.stock_by_size->>v_size)::integer,0);
        update public.products set stock_by_size=jsonb_set(stock_by_size,array[v_size],to_jsonb(v_stock+v_qty),true),
          stock_qty=coalesce(stock_qty,0)+v_qty where id=v_product.id;
      else
        update public.products set stock_qty=coalesce(stock_qty,0)+v_qty where id=v_product.id;
      end if;
    end loop;
    update public.payment_intents set status='Expired',updated_at=now()
      where id=v_intent.id and status='Reserved';
  end if;
  update public.payment_checkout_keys set gateway_order_id=null,gateway_order_status='Failed',
    creation_started_at=null,reservation_token=null
    where user_id=p_user_id and checkout_key=p_checkout_key;
  return true;
end;
$function$;

create or replace function public.begin_payment_checkout_attempt(
  p_order jsonb, p_amount_paise bigint, p_checkout_key text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $function$
declare
  v_user_id uuid := nullif(p_order->>'user_id','')::uuid;
  v_key public.payment_checkout_keys%rowtype;
  v_intent public.payment_intents%rowtype;
  v_token text;
  v_result jsonb;
  v_fingerprint text := md5(p_order::text || ':' || p_amount_paise::text);
begin
  if v_user_id is null or p_checkout_key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
     or p_amount_paise < 100 then raise exception 'Invalid checkout reservation request'; end if;
  insert into public.payment_checkout_keys(user_id,checkout_key,gateway_order_status)
    values(v_user_id,p_checkout_key,'Failed') on conflict(user_id,checkout_key) do nothing;
  select * into v_key from public.payment_checkout_keys
    where user_id=v_user_id and checkout_key=p_checkout_key for update;
  if v_key.request_fingerprint is not null and v_key.request_fingerprint is distinct from v_fingerprint then
    raise exception 'Checkout details changed; refresh checkout to start a new payment attempt';
  end if;

  if v_key.gateway_order_status='Ready' and v_key.gateway_order_id is not null then
    select * into v_intent from public.payment_intents where gateway_order_id=v_key.gateway_order_id;
    if not found then raise exception 'Idempotent checkout points to a missing payment intent'; end if;
    if v_intent.status='Paid' then
      return jsonb_build_object('action','paid','order_id',v_intent.order_id);
    end if;
    if v_intent.status='Reserved' and v_intent.expires_at>now() then
      if v_key.request_fingerprint is null then
        update public.payment_checkout_keys set request_fingerprint=v_fingerprint
          where user_id=v_user_id and checkout_key=p_checkout_key;
      end if;
      return jsonb_build_object('action','reuse','gateway_order_id',v_intent.gateway_order_id,
        'amount_paise',round(v_intent.total_amount*100)::bigint);
    end if;
    update public.payment_checkout_keys set gateway_order_id=null,gateway_order_status='Failed',
      reservation_token=null,creation_started_at=null where user_id=v_user_id and checkout_key=p_checkout_key;
    v_key.gateway_order_status := 'Failed';
  end if;

  if v_key.gateway_order_status='Creating' then
    if v_key.creation_started_at > now()-interval '2 minutes' then
      return jsonb_build_object('action','busy','retry_after_seconds',15);
    end if;
    perform public.release_payment_checkout_reservation(v_user_id,p_checkout_key,v_key.reservation_token);
    select * into v_key from public.payment_checkout_keys
      where user_id=v_user_id and checkout_key=p_checkout_key for update;
  end if;

  v_token := 'pending_' || replace(gen_random_uuid()::text,'-','');
  v_result := public.reserve_order_stock_for_payment(p_order,v_token,p_amount_paise);
  select * into v_intent from public.payment_intents where gateway_order_id=v_token;
  if not found then raise exception 'Stock reservation could not be created'; end if;
  update public.payment_checkout_keys set gateway_order_id=v_token,gateway_order_status='Creating',
    creation_started_at=now(),reservation_token=v_token,request_fingerprint=v_fingerprint
    where user_id=v_user_id and checkout_key=p_checkout_key;
  return jsonb_build_object('action','create','reservation_token',v_token,
    'amount_paise',round(v_intent.total_amount*100)::bigint);
end;
$function$;

create or replace function public.complete_payment_checkout_attempt(
  p_user_id uuid,p_checkout_key text,p_reservation_token text,p_gateway_order_id text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $function$
declare
  v_key public.payment_checkout_keys%rowtype;
  v_intent public.payment_intents%rowtype;
begin
  select * into v_key from public.payment_checkout_keys
    where user_id=p_user_id and checkout_key=p_checkout_key for update;
  if not found then raise exception 'Checkout reservation not found'; end if;
  if v_key.gateway_order_status='Ready' and v_key.gateway_order_id=p_gateway_order_id then
    select * into v_intent from public.payment_intents where gateway_order_id=p_gateway_order_id;
    return to_jsonb(v_intent);
  end if;
  if v_key.gateway_order_status<>'Creating' or v_key.reservation_token is distinct from p_reservation_token then
    raise exception 'Checkout reservation changed; start a new payment attempt';
  end if;
  update public.payment_intents set gateway_order_id=p_gateway_order_id,updated_at=now()
    where gateway_order_id=p_reservation_token and status='Reserved'
    returning * into v_intent;
  if not found then raise exception 'Reserved payment intent not found'; end if;
  update public.payment_checkout_keys set gateway_order_id=p_gateway_order_id,
    gateway_order_status='Ready',creation_started_at=null,reservation_token=null
    where user_id=p_user_id and checkout_key=p_checkout_key;
  return to_jsonb(v_intent);
end;
$function$;

revoke all on function public.release_payment_checkout_reservation(uuid,text,text) from public,anon,authenticated;
revoke all on function public.begin_payment_checkout_attempt(jsonb,bigint,text) from public,anon,authenticated;
revoke all on function public.complete_payment_checkout_attempt(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.release_payment_checkout_reservation(uuid,text,text) to service_role;
grant execute on function public.begin_payment_checkout_attempt(jsonb,bigint,text) to service_role;
grant execute on function public.complete_payment_checkout_attempt(uuid,text,text,text) to service_role;
