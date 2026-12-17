-- Stage 12: India-only coupons, atomic redemption, newsletter consent and marketing events.
-- Prepared for review only. Do not apply to Production until a verified backup and explicit approval.

alter table public.coupons
  add column if not exists starts_at timestamptz,
  add column if not exists max_discount numeric(12,2),
  add column if not exists eligible_product_ids uuid[],
  add column if not exists eligible_categories text[],
  add column if not exists per_customer_limit integer not null default 1,
  add column if not exists total_usage_limit integer,
  add column if not exists usage_count integer not null default 0,
  add column if not exists updated_at timestamptz not null default now();

alter table public.orders
  add column if not exists coupon_code text,
  add column if not exists discount_amount numeric(12,2) not null default 0;

create unique index if not exists coupons_code_upper_key on public.coupons (upper(code));
create index if not exists coupons_active_window_idx on public.coupons (active, starts_at, expires_at);

create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons(id),
  order_id uuid not null unique references public.orders(id),
  user_id uuid not null,
  customer_email text not null,
  discount_amount numeric(12,2) not null check (discount_amount >= 0),
  created_at timestamptz not null default now()
);
create index if not exists coupon_redemptions_customer_idx
  on public.coupon_redemptions (coupon_id, user_id, created_at desc);

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  consent_at timestamptz not null,
  source text not null default 'website',
  status text not null default 'subscribed' check (status in ('subscribed','unsubscribed')),
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists newsletter_subscribers_status_idx
  on public.newsletter_subscribers (status, created_at desc);

create table if not exists public.marketing_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  user_id uuid,
  email text,
  coupon_id uuid references public.coupons(id),
  order_id uuid references public.orders(id),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists marketing_events_type_date_idx
  on public.marketing_events (event_type, created_at desc);

alter table public.coupon_redemptions enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.marketing_events enable row level security;

revoke all on public.coupons, public.coupon_redemptions, public.newsletter_subscribers, public.marketing_events from anon, authenticated;
grant all on public.coupon_redemptions, public.newsletter_subscribers, public.marketing_events to service_role;
grant select, insert, update, delete on public.coupons to service_role;

create or replace function public.quote_coupon(
  p_code text,
  p_customer_id uuid,
  p_email text,
  p_order_amount numeric,
  p_items jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_coupon public.coupons%rowtype;
  v_used integer;
  v_eligible numeric(12,2);
  v_discount numeric(12,2);
begin
  if coalesce(trim(p_code), '') = '' or p_customer_id is null or p_order_amount is null or p_order_amount <= 0 then
    return jsonb_build_object('valid', false, 'reason', 'Enter a valid coupon and order.');
  end if;

  select * into v_coupon
    from public.coupons
    where upper(code) = upper(trim(p_code)) and active = true
    limit 1;
  if not found then return jsonb_build_object('valid', false, 'reason', 'Coupon code is invalid or inactive.'); end if;
  if v_coupon.starts_at is not null and now() < v_coupon.starts_at then
    return jsonb_build_object('valid', false, 'reason', 'This coupon is not active yet.');
  end if;
  if v_coupon.expires_at is not null and now() >= v_coupon.expires_at then
    return jsonb_build_object('valid', false, 'reason', 'This coupon has expired.');
  end if;
  if p_order_amount < coalesce(v_coupon.min_order, 0) then
    return jsonb_build_object('valid', false, 'reason', 'Minimum order value for this coupon is not met.');
  end if;
  if v_coupon.total_usage_limit is not null and v_coupon.usage_count >= v_coupon.total_usage_limit then
    return jsonb_build_object('valid', false, 'reason', 'This coupon usage limit has been reached.');
  end if;

  select count(*) into v_used from public.coupon_redemptions
    where coupon_id = v_coupon.id and user_id = p_customer_id;
  if v_used >= greatest(coalesce(v_coupon.per_customer_limit, 1), 1) then
    return jsonb_build_object('valid', false, 'reason', 'You have already used this coupon the maximum allowed number of times.');
  end if;

  if coalesce(cardinality(v_coupon.eligible_product_ids), 0) = 0
     and coalesce(cardinality(v_coupon.eligible_categories), 0) = 0 then
    v_eligible := p_order_amount;
  else
    select coalesce(sum(
      greatest(coalesce((item->>'sale_price')::numeric, 0), 0) *
      greatest(coalesce((item->>'quantity')::integer, 0), 0)
    ), 0)
    into v_eligible
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) as items(item)
    where (
      coalesce(cardinality(v_coupon.eligible_product_ids), 0) = 0
      or (item->>'id')::uuid = any(v_coupon.eligible_product_ids)
    ) and (
      coalesce(cardinality(v_coupon.eligible_categories), 0) = 0
      or item->>'category' = any(v_coupon.eligible_categories)
    );
  end if;

  if v_eligible <= 0 then
    return jsonb_build_object('valid', false, 'reason', 'Your cart has no products eligible for this coupon.');
  end if;

  if v_coupon.discount_type = 'percentage' then
    v_discount := v_eligible * v_coupon.discount_value / 100;
  elsif v_coupon.discount_type = 'fixed' then
    v_discount := v_coupon.discount_value;
  else
    return jsonb_build_object('valid', false, 'reason', 'Coupon discount configuration is invalid.');
  end if;
  if v_coupon.max_discount is not null then v_discount := least(v_discount, v_coupon.max_discount); end if;
  v_discount := least(greatest(v_discount, 0), v_eligible);
  return jsonb_build_object(
    'valid', true, 'coupon_id', v_coupon.id, 'code', v_coupon.code,
    'eligible_subtotal', round(v_eligible, 2),
    'discount_amount', round(v_discount, 2),
    'final_total', round(greatest(p_order_amount - v_discount, 0), 2)
  );
end;
$function$;

create or replace function public.place_order_with_stock_and_coupon(
  p_order jsonb,
  p_coupon_code text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_item jsonb;
  v_product public.products%rowtype;
  v_size text;
  v_qty integer;
  v_current integer;
  v_items jsonb := '[]'::jsonb;
  v_order public.orders%rowtype;
  v_id uuid;
  v_price numeric(12,2);
  v_subtotal numeric(12,2) := 0;
  v_quote jsonb;
  v_coupon public.coupons%rowtype;
  v_discount numeric(12,2) := 0;
  v_code text := nullif(upper(trim(coalesce(p_coupon_code, ''))), '');
begin
  if jsonb_typeof(p_order->'items') <> 'array'
     or jsonb_array_length(p_order->'items') < 1
     or jsonb_array_length(p_order->'items') > 50 then
    raise exception 'Invalid order items';
  end if;

  for v_item in select value from jsonb_array_elements(p_order->'items')
  loop
    v_id := (v_item->>'id')::uuid;
    v_size := coalesce(v_item->>'size', '');
    v_qty := (v_item->>'quantity')::integer;
    if v_qty < 1 or v_qty > 20 or v_size = '' then raise exception 'Invalid item quantity or size'; end if;

    select * into v_product from public.products
      where id = v_id and is_active = true for update;
    if not found then raise exception 'A product is no longer available'; end if;

    if array_length(v_product.sizes, 1) is not null
       and cardinality(v_product.sizes) > 0
       and not (v_size = any(v_product.sizes)) then
      raise exception '%: selected size is unavailable', v_product.name;
    end if;

    if v_product.stock_by_size is not null then
      v_current := coalesce((v_product.stock_by_size->>v_size)::integer, 0);
      if v_current < v_qty then raise exception '% size % has insufficient stock', v_product.name, v_size; end if;
      update public.products
        set stock_by_size = jsonb_set(stock_by_size, array[v_size], to_jsonb(v_current - v_qty), true),
            stock_qty = greatest(0, stock_qty - v_qty)
        where id = v_id;
    else
      if coalesce(v_product.stock_qty, 0) < v_qty then raise exception '% has insufficient stock', v_product.name; end if;
      update public.products set stock_qty = stock_qty - v_qty where id = v_id;
    end if;

    v_price := coalesce(v_product.sale_price, v_product.mrp, 0);
    if v_price < 0 then raise exception 'Invalid product price'; end if;
    v_subtotal := v_subtotal + v_price * v_qty;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'id', v_product.id, 'slug', v_product.slug, 'name', v_product.name,
      'category', v_product.category, 'size', v_size, 'quantity', v_qty,
      'sale_price', v_price, 'image_url', v_product.image_url
    ));
  end loop;

  if v_code is not null then
    select * into v_coupon from public.coupons
      where upper(code) = v_code and active = true for update;
    if not found then raise exception 'COUPON: Coupon code is invalid or inactive.'; end if;

    v_quote := public.quote_coupon(
      v_code, nullif(p_order->>'user_id','')::uuid,
      coalesce(p_order->>'email',''), v_subtotal, v_items
    );
    if coalesce((v_quote->>'valid')::boolean, false) is not true then
      raise exception 'COUPON: %', coalesce(v_quote->>'reason', 'Coupon cannot be applied.');
    end if;
    v_discount := coalesce((v_quote->>'discount_amount')::numeric, 0);
    update public.coupons set usage_count = usage_count + 1, updated_at = now() where id = v_coupon.id;
  end if;

  insert into public.orders (
    user_id, customer_name, email, phone, address, city, state, pincode,
    items, total_amount, payment_method, status, coupon_code, discount_amount
  ) values (
    nullif(p_order->>'user_id','')::uuid,
    p_order->>'customer_name', coalesce(p_order->>'email',''),
    p_order->>'phone', p_order->>'address', p_order->>'city',
    p_order->>'state', p_order->>'pincode', v_items,
    greatest(v_subtotal - v_discount, 0), 'COD', 'Placed', v_code, v_discount
  ) returning * into v_order;

  if v_code is not null then
    insert into public.coupon_redemptions(coupon_id, order_id, user_id, customer_email, discount_amount)
    values (v_coupon.id, v_order.id, nullif(p_order->>'user_id','')::uuid,
      coalesce(p_order->>'email',''), v_discount);
    insert into public.marketing_events(event_type, user_id, email, coupon_id, order_id, metadata)
    values ('coupon_redeemed', nullif(p_order->>'user_id','')::uuid,
      coalesce(p_order->>'email',''), v_coupon.id, v_order.id,
      jsonb_build_object('code', v_code, 'discount_amount', v_discount, 'currency', 'INR'));
  end if;

  return to_jsonb(v_order);
end;
$function$;

revoke all on function public.quote_coupon(text, uuid, text, numeric, jsonb) from public, anon, authenticated;
revoke all on function public.place_order_with_stock_and_coupon(jsonb, text) from public, anon, authenticated;
grant execute on function public.quote_coupon(text, uuid, text, numeric, jsonb) to service_role;
grant execute on function public.place_order_with_stock_and_coupon(jsonb, text) to service_role;
