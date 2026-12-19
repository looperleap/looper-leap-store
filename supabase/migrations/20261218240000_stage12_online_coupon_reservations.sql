-- Stage 12: reserve online coupon quota atomically with the payment intent.
-- Source-only migration. Apply only to an isolated non-Production database after review.

create table if not exists public.coupon_payment_reservations (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons(id),
  payment_intent_id uuid not null unique references public.payment_intents(id) on delete cascade,
  user_id uuid not null,
  status text not null default 'Reserved' check (status in ('Reserved','Redeemed','Released')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists coupon_payment_reservations_capacity_idx
  on public.coupon_payment_reservations(coupon_id,status,expires_at);
create index if not exists coupon_payment_reservations_customer_idx
  on public.coupon_payment_reservations(coupon_id,user_id,status,expires_at);

alter table public.coupon_payment_reservations enable row level security;
revoke all on public.coupon_payment_reservations from public, anon, authenticated;
grant all on public.coupon_payment_reservations to service_role;

create or replace function public.reserve_coupon_for_payment_intent()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_coupon public.coupons%rowtype;
  v_pending_total integer;
  v_pending_customer integer;
  v_used_customer integer;
begin
  if nullif(trim(coalesce(new.coupon_code,'')),'') is null then
    return new;
  end if;

  select * into v_coupon
    from public.coupons
    where upper(code)=upper(trim(new.coupon_code))
    for update;
  if not found or not v_coupon.active then
    raise exception 'COUPON: Coupon code is invalid or inactive.';
  end if;

  select count(*) into v_pending_total
    from public.coupon_payment_reservations
    where coupon_id=v_coupon.id and status='Reserved' and expires_at>now();
  if v_coupon.total_usage_limit is not null
     and v_coupon.usage_count + v_pending_total >= v_coupon.total_usage_limit then
    raise exception 'COUPON: Coupon usage limit has been reached.';
  end if;

  select count(*) into v_used_customer
    from public.coupon_redemptions
    where coupon_id=v_coupon.id and user_id=new.user_id;
  select count(*) into v_pending_customer
    from public.coupon_payment_reservations
    where coupon_id=v_coupon.id and user_id=new.user_id
      and status='Reserved' and expires_at>now();
  if v_used_customer + v_pending_customer >= greatest(coalesce(v_coupon.per_customer_limit,1),1) then
    raise exception 'COUPON: Customer coupon usage limit has been reached.';
  end if;

  insert into public.coupon_payment_reservations(coupon_id,payment_intent_id,user_id,expires_at)
  values(v_coupon.id,new.id,new.user_id,new.expires_at);
  return new;
end;
$function$;

drop trigger if exists payment_intent_coupon_reservation on public.payment_intents;
create trigger payment_intent_coupon_reservation
after insert on public.payment_intents
for each row execute function public.reserve_coupon_for_payment_intent();

create or replace function public.release_expired_coupon_payment_reservation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  if old.status='Reserved' and new.status='Expired' then
    update public.coupon_payment_reservations
      set status='Released',updated_at=now()
      where payment_intent_id=new.id and status='Reserved';
  end if;
  return new;
end;
$function$;

drop trigger if exists payment_intent_coupon_release on public.payment_intents;
create trigger payment_intent_coupon_release
after update of status on public.payment_intents
for each row execute function public.release_expired_coupon_payment_reservation();

create or replace function public.guard_coupon_redemption_capacity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_coupon public.coupons%rowtype;
  v_order public.orders%rowtype;
  v_intent public.payment_intents%rowtype;
  v_pending_total integer;
  v_pending_customer integer;
  v_used_customer integer;
begin
  select * into v_coupon from public.coupons where id=new.coupon_id for update;
  if not found then raise exception 'Coupon not found'; end if;

  select * into v_order from public.orders where id=new.order_id;
  if found and v_order.gateway_order_id is not null then
    select * into v_intent from public.payment_intents
      where gateway_order_id=v_order.gateway_order_id and status='Reserved'
      for update;
    if found then
      update public.coupon_payment_reservations
        set status='Redeemed',updated_at=now()
        where payment_intent_id=v_intent.id and status='Reserved';
      if not found then
        raise exception 'Online coupon reservation is missing or no longer active';
      end if;
    end if;
  end if;

  select count(*) into v_pending_total
    from public.coupon_payment_reservations
    where coupon_id=new.coupon_id and status='Reserved' and expires_at>now();
  if v_coupon.total_usage_limit is not null
     and v_coupon.usage_count + v_pending_total > v_coupon.total_usage_limit then
    raise exception 'Coupon total usage limit is reserved by another checkout.';
  end if;

  select count(*) into v_used_customer
    from public.coupon_redemptions
    where coupon_id=new.coupon_id and user_id=new.user_id;
  select count(*) into v_pending_customer
    from public.coupon_payment_reservations
    where coupon_id=new.coupon_id and user_id=new.user_id
      and status='Reserved' and expires_at>now();
  if v_used_customer + v_pending_customer >= greatest(coalesce(v_coupon.per_customer_limit,1),1) then
    raise exception 'Coupon customer usage limit is reserved by another checkout.';
  end if;
  return new;
end;
$function$;

drop trigger if exists coupon_redemption_capacity_guard on public.coupon_redemptions;
create trigger coupon_redemption_capacity_guard
before insert on public.coupon_redemptions
for each row execute function public.guard_coupon_redemption_capacity();

revoke all on function public.reserve_coupon_for_payment_intent() from public,anon,authenticated;
revoke all on function public.release_expired_coupon_payment_reservation() from public,anon,authenticated;
revoke all on function public.guard_coupon_redemption_capacity() from public,anon,authenticated;
grant execute on function public.reserve_coupon_for_payment_intent() to service_role;
grant execute on function public.release_expired_coupon_payment_reservation() to service_role;
grant execute on function public.guard_coupon_redemption_capacity() to service_role;

comment on table public.coupon_payment_reservations is
  'Atomic quota holds for online payment intents. Reserved rows consume coupon capacity until captured or released.';


create or replace function public.online_coupon_reservation_ready()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $function$
  select
    to_regclass('public.coupon_payment_reservations') is not null
    and exists (
      select 1 from pg_trigger
      where tgrelid='public.payment_intents'::regclass
        and tgname='payment_intent_coupon_reservation'
        and not tgisinternal and tgenabled in ('O','A')
    )
    and exists (
      select 1 from pg_trigger
      where tgrelid='public.coupon_redemptions'::regclass
        and tgname='coupon_redemption_capacity_guard'
        and not tgisinternal and tgenabled in ('O','A')
    )
    and exists (
      select 1 from pg_trigger
      where tgrelid='public.coupons'::regclass
        and tgname='coupon_terms_pending_reservation_guard'
        and not tgisinternal and tgenabled in ('O','A')
    );
$function$;
revoke all on function public.online_coupon_reservation_ready() from public,anon,authenticated;
grant execute on function public.online_coupon_reservation_ready() to service_role;


create or replace function public.prevent_coupon_terms_change_with_pending_reservations()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  if row(new.code,new.discount_type,new.discount_value,new.min_order,new.active,new.expires_at,
         new.starts_at,new.max_discount,new.eligible_product_ids,new.eligible_categories,
         new.per_customer_limit,new.total_usage_limit)
     is distinct from
     row(old.code,old.discount_type,old.discount_value,old.min_order,old.active,old.expires_at,
         old.starts_at,old.max_discount,old.eligible_product_ids,old.eligible_categories,
         old.per_customer_limit,old.total_usage_limit)
     and exists (
       select 1 from public.coupon_payment_reservations
       where coupon_id=old.id and status='Reserved' and expires_at>now()
     ) then
    raise exception 'Coupon terms cannot change while an online payment reservation is pending.';
  end if;
  return new;
end;
$function$;

drop trigger if exists coupon_terms_pending_reservation_guard on public.coupons;
create trigger coupon_terms_pending_reservation_guard
before update on public.coupons
for each row execute function public.prevent_coupon_terms_change_with_pending_reservations();

revoke all on function public.prevent_coupon_terms_change_with_pending_reservations() from public,anon,authenticated;
grant execute on function public.prevent_coupon_terms_change_with_pending_reservations() to service_role;
