-- Stage 10.1: Razorpay sandbox verification hardening.
-- Source only. Never execute on Production without separate explicit approval.
-- No live credentials are configured and this migration is not applied automatically.
alter table public.payment_intents
  add column if not exists last_attempt_status text,
  add column if not exists last_failure_code text,
  add column if not exists last_failure_description text,
  add column if not exists last_attempt_at timestamptz;

create table if not exists public.payment_checkout_keys (
  user_id uuid not null, checkout_key text not null, gateway_order_id text,
  created_at timestamptz not null default now(),
  primary key (user_id, checkout_key), unique (gateway_order_id),
  check (checkout_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
);
alter table public.payment_checkout_keys enable row level security;
revoke all on public.payment_checkout_keys from public, anon, authenticated;
grant all on public.payment_checkout_keys to service_role;

create or replace function public.reserve_order_stock_for_payment_idempotent(
  p_order jsonb, p_gateway_order_id text, p_amount_paise bigint, p_checkout_key text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $function$
declare
  v_user_id uuid := nullif(p_order->>'user_id','')::uuid;
  v_key public.payment_checkout_keys%rowtype;
  v_intent public.payment_intents%rowtype;
  v_reserved jsonb;
begin
  if v_user_id is null or p_checkout_key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
    raise exception 'Invalid payment checkout idempotency key';
  end if;
  insert into public.payment_checkout_keys(user_id,checkout_key) values(v_user_id,p_checkout_key)
    on conflict (user_id,checkout_key) do nothing;
  select * into v_key from public.payment_checkout_keys where user_id=v_user_id and checkout_key=p_checkout_key for update;
  if v_key.gateway_order_id is not null then
    select * into v_intent from public.payment_intents where gateway_order_id=v_key.gateway_order_id;
    if not found then raise exception 'Idempotent payment reservation is missing'; end if;
    if v_intent.status <> 'Reserved' or v_intent.expires_at <= now() then
      raise exception 'Payment reservation expired; reload checkout to start a new attempt';
    end if;
    return to_jsonb(v_intent);
  end if;
  v_reserved := public.reserve_order_stock_for_payment(p_order,p_gateway_order_id,p_amount_paise);
  select * into v_intent from public.payment_intents where gateway_order_id=p_gateway_order_id;
  if not found then raise exception 'Payment reservation was not created'; end if;
  update public.payment_checkout_keys set gateway_order_id=p_gateway_order_id
    where user_id=v_user_id and checkout_key=p_checkout_key;
  return to_jsonb(v_intent);
end;
$function$;

create table if not exists public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  gateway_payment_id text not null unique, gateway_order_id text not null,
  status text not null check (status in ('Failed','Captured')),
  failure_code text, failure_description text,
  amount_paise bigint not null check (amount_paise >= 0),
  currency text not null check (currency='INR'),
  occurred_at timestamptz, created_at timestamptz not null default now()
);
alter table public.payment_attempts enable row level security;
revoke all on public.payment_attempts from public, anon, authenticated;
grant all on public.payment_attempts to service_role;

create table if not exists public.payment_webhook_events (
  event_id text primary key, event_type text not null, payload jsonb not null,
  processing_status text not null default 'Processed' check (processing_status in ('Processed','Ignored')),
  received_at timestamptz not null default now()
);
alter table public.payment_webhook_events enable row level security;
revoke all on public.payment_webhook_events from public, anon, authenticated;
grant all on public.payment_webhook_events to service_role;


create or replace function public.complete_payment_intent_safe(
  p_gateway_order_id text, p_gateway_payment_id text, p_amount_paise bigint
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $function$
declare v_intent public.payment_intents%rowtype;
begin
  select * into v_intent from public.payment_intents where gateway_order_id=p_gateway_order_id for update;
  if not found then raise exception 'Payment reservation not found'; end if;
  if v_intent.status='Paid' and v_intent.gateway_payment_id is distinct from p_gateway_payment_id then
    raise exception 'Multiple captured payment attempts detected; manual refund review required';
  end if;
  return public.complete_payment_intent(p_gateway_order_id,p_gateway_payment_id,p_amount_paise);
end;
$function$;
revoke all on function public.complete_payment_intent_safe(text,text,bigint) from public,anon,authenticated;
grant execute on function public.complete_payment_intent_safe(text,text,bigint) to service_role;

create or replace function public.process_razorpay_webhook(p_event_id text,p_event_type text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $function$
declare
  v_payment jsonb := p_payload #> '{payload,payment,entity}';
  v_order_id text := v_payment->>'order_id'; v_payment_id text := v_payment->>'id';
  v_amount bigint := coalesce((v_payment->>'amount')::bigint,0);
  v_currency text := coalesce(v_payment->>'currency',''); v_result jsonb;
begin
  if coalesce(trim(p_event_id),'')='' or coalesce(trim(p_event_type),'')='' then raise exception 'Missing Razorpay event identity'; end if;
  insert into public.payment_webhook_events(event_id,event_type,payload,processing_status)
    values(p_event_id,p_event_type,p_payload,case when p_event_type in ('payment.captured','payment.failed') then 'Processed' else 'Ignored' end)
    on conflict (event_id) do nothing;
  if not found then return jsonb_build_object('duplicate',true,'result','already_processed'); end if;

  if p_event_type='payment.captured' then
    if v_order_id is null or v_payment_id is null or v_currency<>'INR' or v_amount<100 then raise exception 'Invalid captured payment webhook payload'; end if;
    v_result := public.complete_payment_intent_safe(v_order_id,v_payment_id,v_amount);
    insert into public.payment_attempts(gateway_payment_id,gateway_order_id,status,amount_paise,currency,occurred_at)
      values(v_payment_id,v_order_id,'Captured',v_amount,'INR',to_timestamp(coalesce((v_payment->>'created_at')::bigint,extract(epoch from now())::bigint)))
      on conflict (gateway_payment_id) do nothing;
  elsif p_event_type='payment.failed' then
    if v_order_id is null or v_payment_id is null or v_currency<>'INR' or v_amount<0 then raise exception 'Invalid failed payment webhook payload'; end if;
    insert into public.payment_attempts(gateway_payment_id,gateway_order_id,status,failure_code,failure_description,amount_paise,currency,occurred_at)
      values(v_payment_id,v_order_id,'Failed',left(v_payment->>'error_code',100),left(v_payment->>'error_description',500),v_amount,'INR',
        to_timestamp(coalesce((v_payment->>'created_at')::bigint,extract(epoch from now())::bigint)))
      on conflict (gateway_payment_id) do nothing;
    update public.payment_intents set last_attempt_status='Failed',
      last_failure_code=left(v_payment->>'error_code',100),last_failure_description=left(v_payment->>'error_description',500),
      last_attempt_at=now(),updated_at=now() where gateway_order_id=v_order_id and status='Reserved';
    v_result := jsonb_build_object('retry_allowed',true);
  else
    v_result := jsonb_build_object('ignored',true);
  end if;
  return jsonb_build_object('duplicate',false,'result',coalesce(v_result,'{}'::jsonb));
end;
$function$;

revoke all on function public.reserve_order_stock_for_payment_idempotent(jsonb,text,bigint,text) from public,anon,authenticated;
revoke all on function public.process_razorpay_webhook(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.reserve_order_stock_for_payment_idempotent(jsonb,text,bigint,text) to service_role;
grant execute on function public.process_razorpay_webhook(text,text,jsonb) to service_role;
comment on table public.payment_webhook_events is 'Unique Razorpay event IDs prevent duplicate webhook side effects.';
comment on table public.payment_attempts is 'Audit log of captured and failed Razorpay attempts; INR only.';
