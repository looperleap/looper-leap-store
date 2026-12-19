do $roles$
begin
  if not exists (select 1 from pg_roles where rolname='anon') then execute 'create role anon nologin'; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then execute 'create role authenticated nologin'; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then execute 'create role service_role nologin'; end if;
end
$roles$;

create table public.products (
  id uuid primary key,
  stock_qty integer not null,
  stock_by_size jsonb
);

create table public.payment_intents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  gateway_order_id text not null unique,
  gateway_payment_id text unique,
  status text not null default 'Reserved',
  items jsonb not null,
  total_amount numeric(12,2) not null,
  expires_at timestamptz not null default (now()+interval '15 minutes'),
  order_id uuid,
  updated_at timestamptz not null default now()
);

create table public.payment_checkout_keys (
  user_id uuid not null,
  checkout_key text not null,
  gateway_order_id text unique,
  primary key(user_id,checkout_key)
);

create or replace function public.reserve_order_stock_for_payment(
  p_order jsonb,p_gateway_order_id text,p_amount_paise bigint
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $function$
declare
  v_item jsonb;
  v_product public.products%rowtype;
  v_intent public.payment_intents%rowtype;
  v_qty integer;
begin
  for v_item in select value from jsonb_array_elements(p_order->'items') as x(value)
  loop
    v_qty := (v_item->>'quantity')::integer;
    select * into v_product from public.products where id=(v_item->>'id')::uuid for update;
    if not found or v_product.stock_qty < v_qty then raise exception 'Insufficient stock'; end if;
    update public.products set stock_qty=stock_qty-v_qty where id=v_product.id;
  end loop;
  insert into public.payment_intents(user_id,gateway_order_id,status,items,total_amount)
  values((p_order->>'user_id')::uuid,p_gateway_order_id,'Reserved',p_order->'items',p_amount_paise::numeric/100)
  returning * into v_intent;
  return to_jsonb(v_intent);
end;
$function$;


create or replace function public.complete_payment_intent(
  p_gateway_order_id text,p_gateway_payment_id text,p_amount_paise bigint
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $function$
declare v_intent public.payment_intents%rowtype;
begin
  select * into v_intent from public.payment_intents where gateway_order_id=p_gateway_order_id for update;
  if not found or round(v_intent.total_amount*100)::bigint<>p_amount_paise then raise exception 'Payment does not match reservation'; end if;
  if v_intent.status='Paid' then return to_jsonb(v_intent); end if;
  update public.payment_intents set status='Paid',gateway_payment_id=p_gateway_payment_id,
    order_id=gen_random_uuid(),updated_at=now() where id=v_intent.id returning * into v_intent;
  return to_jsonb(v_intent);
end;
$function$;

create or replace function public.complete_payment_intent_safe(
  p_gateway_order_id text,p_gateway_payment_id text,p_amount_paise bigint
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $function$
declare v_intent public.payment_intents%rowtype;
begin
  select * into v_intent from public.payment_intents where gateway_order_id=p_gateway_order_id for update;
  if not found then raise exception 'Payment reservation not found'; end if;
  if v_intent.status='Paid' and v_intent.gateway_payment_id is distinct from p_gateway_payment_id then
    raise exception 'Multiple captured payment attempts detected';
  end if;
  return public.complete_payment_intent(p_gateway_order_id,p_gateway_payment_id,p_amount_paise);
end;
$function$;

insert into public.products(id,stock_qty) values('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',10);
