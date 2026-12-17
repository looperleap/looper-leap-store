-- Stage 10: India-only Razorpay payments with time-limited stock reservation.
-- Source migration only. Do not execute against Production without a verified backup and explicit approval.

alter table public.products add column if not exists hsn_code text, add column if not exists gst_rate numeric(5,2);

alter table public.orders
  add column if not exists payment_status text not null default 'Pending',
  add column if not exists payment_provider text,
  add column if not exists gateway_order_id text,
  add column if not exists gateway_payment_id text,
  add column if not exists coupon_code text,
  add column if not exists discount_amount numeric(12,2) not null default 0;

create unique index if not exists orders_gateway_order_id_unique
  on public.orders (gateway_order_id) where gateway_order_id is not null;
create unique index if not exists orders_gateway_payment_id_unique
  on public.orders (gateway_payment_id) where gateway_payment_id is not null;

create table if not exists public.payment_intents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  gateway_order_id text not null unique,
  gateway_payment_id text unique,
  customer_name text not null,
  email text not null default '',
  phone text not null,
  address text not null,
  city text not null,
  state text not null,
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  subtotal_amount numeric(12,2) not null check (subtotal_amount > 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  total_amount numeric(12,2) not null check (total_amount > 0),
  coupon_code text,
  status text not null default 'Reserved' check (status in ('Reserved','Paid','Expired')),
  order_id uuid references public.orders(id),
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists payment_intents_expiry_idx on public.payment_intents(status, expires_at);
alter table public.payment_intents enable row level security;
revoke all on public.payment_intents from anon, authenticated;
grant all on public.payment_intents to service_role;

create or replace function public.reserve_order_stock_for_payment(
  p_order jsonb,
  p_gateway_order_id text,
  p_amount_paise bigint
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $function$
declare
  v_item jsonb; v_product public.products%rowtype; v_id uuid; v_size text; v_qty integer; v_current integer;
  v_items jsonb := '[]'::jsonb; v_subtotal numeric(12,2) := 0; v_discount numeric(12,2) := 0;
  v_total numeric(12,2); v_price numeric(12,2); v_quote jsonb; v_code text;
  v_user_id uuid := nullif(p_order->>'user_id','')::uuid;
  v_existing public.payment_intents%rowtype; v_intent public.payment_intents%rowtype;
begin
  if v_user_id is null or coalesce(trim(p_gateway_order_id),'') = '' or p_amount_paise < 100 then
    raise exception 'Invalid payment reservation';
  end if;
  select * into v_existing from public.payment_intents where gateway_order_id = p_gateway_order_id for update;
  if found then return to_jsonb(v_existing); end if;
  if jsonb_typeof(p_order->'items') <> 'array' or jsonb_array_length(p_order->'items') < 1 or jsonb_array_length(p_order->'items') > 50 then
    raise exception 'Invalid order items';
  end if;

  for v_item in
    select value from jsonb_array_elements(p_order->'items') as entries(value)
    order by value->>'id', value->>'size'
  loop
    v_id := (v_item->>'id')::uuid; v_size := coalesce(v_item->>'size',''); v_qty := (v_item->>'quantity')::integer;
    if v_qty < 1 or v_qty > 20 or v_size = '' then raise exception 'Invalid item quantity or size'; end if;
    select * into v_product from public.products where id = v_id and is_active = true for update;
    if not found then raise exception 'A product is no longer available'; end if;
    if cardinality(coalesce(v_product.sizes, '{}'::text[])) > 0 and not (v_size = any(v_product.sizes)) then
      raise exception 'Selected size is unavailable';
    end if;
    if v_product.stock_by_size is not null then
      v_current := coalesce((v_product.stock_by_size->>v_size)::integer, 0);
      if v_current < v_qty then raise exception 'Insufficient size stock'; end if;
      update public.products set stock_by_size = jsonb_set(stock_by_size, array[v_size], to_jsonb(v_current - v_qty), true),
        stock_qty = greatest(0, coalesce(stock_qty,0) - v_qty) where id = v_id;
    else
      if coalesce(v_product.stock_qty,0) < v_qty then raise exception 'Insufficient product stock'; end if;
      update public.products set stock_qty = stock_qty - v_qty where id = v_id;
    end if;
    v_price := coalesce(v_product.sale_price, v_product.mrp, 0);
    if v_price <= 0 then raise exception 'Invalid product price'; end if;
    v_subtotal := v_subtotal + v_price * v_qty;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'id',v_product.id,'slug',v_product.slug,'name',v_product.name,'category',v_product.category,
      'size',v_size,'quantity',v_qty,'sale_price',v_price,'image_url',v_product.image_url,'hsn_code',v_product.hsn_code,'gst_rate',v_product.gst_rate
    ));
  end loop;

  v_code := nullif(upper(trim(coalesce(p_order->>'coupon_code',''))),'');
  if v_code is not null then
    v_quote := public.quote_coupon(v_code, v_user_id, coalesce(p_order->>'email',''), v_subtotal, v_items);
    if coalesce((v_quote->>'valid')::boolean,false) is not true then
      raise exception 'COUPON: %', coalesce(v_quote->>'reason','Coupon is not valid');
    end if;
    v_discount := coalesce((v_quote->>'discount_amount')::numeric,0);
  end if;
  v_total := round(greatest(v_subtotal - v_discount,0),2);
  if round(v_total * 100)::bigint <> p_amount_paise then raise exception 'Payment amount does not match server-calculated total'; end if;

  insert into public.payment_intents(user_id,gateway_order_id,customer_name,email,phone,address,city,state,pincode,items,subtotal_amount,discount_amount,total_amount,coupon_code)
  values(v_user_id,p_gateway_order_id,trim(p_order->>'customer_name'),coalesce(p_order->>'email',''),trim(p_order->>'phone'),
    trim(p_order->>'address'),trim(p_order->>'city'),trim(p_order->>'state'),trim(p_order->>'pincode'),v_items,v_subtotal,v_discount,v_total,v_code)
  returning * into v_intent;
  return to_jsonb(v_intent);
end;
$function$;

create or replace function public.complete_payment_intent(
  p_gateway_order_id text,
  p_gateway_payment_id text,
  p_amount_paise bigint
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $function$
declare
  v_intent public.payment_intents%rowtype; v_order public.orders%rowtype;
  v_coupon public.coupons%rowtype; v_quote jsonb;
begin
  select * into v_intent from public.payment_intents where gateway_order_id = p_gateway_order_id for update;
  if not found then raise exception 'Payment reservation not found'; end if;
  if v_intent.status = 'Paid' and v_intent.order_id is not null then
    select * into v_order from public.orders where id = v_intent.order_id;
    return to_jsonb(v_order);
  end if;
  if v_intent.status <> 'Reserved' or v_intent.expires_at <= now() then raise exception 'Payment reservation expired'; end if;
  if coalesce(trim(p_gateway_payment_id),'') = '' or round(v_intent.total_amount * 100)::bigint <> p_amount_paise then
    raise exception 'Captured payment does not match reservation';
  end if;

  if v_intent.coupon_code is not null then
    select * into v_coupon from public.coupons where upper(code) = upper(v_intent.coupon_code) and active = true for update;
    if not found then raise exception 'Coupon is no longer active'; end if;
    v_quote := public.quote_coupon(v_intent.coupon_code,v_intent.user_id,v_intent.email,v_intent.subtotal_amount,v_intent.items);
    if coalesce((v_quote->>'valid')::boolean,false) is not true
       or round(coalesce((v_quote->>'discount_amount')::numeric,0),2) <> v_intent.discount_amount then
      raise exception 'Coupon eligibility changed before payment confirmation';
    end if;
    update public.coupons set usage_count = usage_count + 1, updated_at = now() where id = v_coupon.id;
  end if;

  insert into public.orders(user_id,customer_name,email,phone,address,city,state,pincode,items,total_amount,payment_method,status,
    payment_status,payment_provider,gateway_order_id,gateway_payment_id,coupon_code,discount_amount)
  values(v_intent.user_id,v_intent.customer_name,v_intent.email,v_intent.phone,v_intent.address,v_intent.city,v_intent.state,v_intent.pincode,
    v_intent.items,v_intent.total_amount,'ONLINE','Placed','Paid','RAZORPAY',v_intent.gateway_order_id,p_gateway_payment_id,
    v_intent.coupon_code,v_intent.discount_amount)
  returning * into v_order;

  if v_intent.coupon_code is not null then
    insert into public.coupon_redemptions(coupon_id,order_id,user_id,customer_email,discount_amount)
    values(v_coupon.id,v_order.id,v_intent.user_id,v_intent.email,v_intent.discount_amount);
    insert into public.marketing_events(event_type,user_id,email,coupon_id,order_id,metadata)
    values('coupon_redeemed',v_intent.user_id,v_intent.email,v_coupon.id,v_order.id,
      jsonb_build_object('code',v_intent.coupon_code,'discount_amount',v_intent.discount_amount,'currency','INR'));
  end if;

  update public.payment_intents set status = 'Paid',gateway_payment_id = p_gateway_payment_id,order_id = v_order.id,updated_at = now()
    where id = v_intent.id;
  return to_jsonb(v_order);
end;
$function$;

create or replace function public.release_expired_payment_intents()
returns integer
language plpgsql security definer set search_path = public, pg_temp
as $function$
declare
  v_intent public.payment_intents%rowtype; v_item jsonb; v_product public.products%rowtype;
  v_size text; v_qty integer; v_stock integer; v_count integer := 0;
begin
  for v_intent in select * from public.payment_intents where status = 'Reserved' and expires_at <= now() for update skip locked
  loop
    for v_item in select value from jsonb_array_elements(coalesce(v_intent.items,'[]'::jsonb))
    loop
      v_size := coalesce(v_item->>'size',''); v_qty := greatest(0,coalesce((v_item->>'quantity')::integer,0));
      if v_qty = 0 then continue; end if;
      select * into v_product from public.products where id = (v_item->>'id')::uuid for update;
      if not found then raise exception 'Reserved product missing; manual inventory reconciliation required'; end if;
      if v_product.stock_by_size is not null and v_size <> '' then
        v_stock := coalesce((v_product.stock_by_size->>v_size)::integer,0);
        update public.products set stock_by_size = jsonb_set(stock_by_size,array[v_size],to_jsonb(v_stock + v_qty),true),
          stock_qty = coalesce(stock_qty,0) + v_qty where id = v_product.id;
      else
        update public.products set stock_qty = coalesce(stock_qty,0) + v_qty where id = v_product.id;
      end if;
    end loop;
    update public.payment_intents set status = 'Expired',updated_at = now() where id = v_intent.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$function$;

revoke all on function public.reserve_order_stock_for_payment(jsonb,text,bigint) from public,anon,authenticated;
revoke all on function public.complete_payment_intent(text,text,bigint) from public,anon,authenticated;
revoke all on function public.release_expired_payment_intents() from public,anon,authenticated;
grant execute on function public.reserve_order_stock_for_payment(jsonb,text,bigint) to service_role;
grant execute on function public.complete_payment_intent(text,text,bigint) to service_role;
grant execute on function public.release_expired_payment_intents() to service_role;
