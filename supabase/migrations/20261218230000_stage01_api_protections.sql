-- Stage 01 API protections. Source migration only; do not apply to Production without separate approval.

create table if not exists public.order_tracking_rate_limits (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  attempt_count integer not null check (attempt_count between 1 and 11),
  updated_at timestamptz not null default now()
);

create index if not exists order_tracking_rate_limits_updated_at_idx
  on public.order_tracking_rate_limits(updated_at);

alter table public.order_tracking_rate_limits enable row level security;
revoke all on table public.order_tracking_rate_limits from public, anon, authenticated;
grant all on table public.order_tracking_rate_limits to service_role;

create or replace function public.consume_order_tracking_rate_limit(p_key_hash text, p_limit integer default 10)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_window_started_at timestamptz;
  v_attempt_count integer;
  v_retry_after integer;
begin
  if p_key_hash !~ '^[0-9a-f]{64}

  insert into public.order_tracking_rate_limits(key_hash, window_started_at, attempt_count, updated_at)
  values (p_key_hash, now(), 1, now())
  on conflict (key_hash) do update
    set window_started_at = case
          when public.order_tracking_rate_limits.window_started_at <= now() - interval '15 minutes'
            then now()
          else public.order_tracking_rate_limits.window_started_at
        end,
        attempt_count = case
          when public.order_tracking_rate_limits.window_started_at <= now() - interval '15 minutes'
            then 1
          else least(public.order_tracking_rate_limits.attempt_count + 1, p_limit + 1)
        end,
        updated_at = now()
  returning window_started_at, attempt_count
    into v_window_started_at, v_attempt_count;

  -- Bound table growth without retaining raw IP addresses.
  delete from public.order_tracking_rate_limits
    where updated_at < now() - interval '24 hours'
      and key_hash <> p_key_hash;

  v_retry_after := greatest(1, ceil(extract(epoch from (v_window_started_at + interval '15 minutes' - now())))::integer);
  return jsonb_build_object(
    'allowed', v_attempt_count <= p_limit,
    'remaining', greatest(0, p_limit - v_attempt_count),
    'retry_after', case when v_attempt_count > p_limit then v_retry_after else 0 end
  );
end;
$function$;

revoke all on function public.consume_order_tracking_rate_limit(text, integer) from public, anon, authenticated;
grant execute on function public.consume_order_tracking_rate_limit(text, integer) to service_role;

create or replace function public.admin_list_customers(
  p_page integer default 1,
  p_page_size integer default 25,
  p_search text default '',
  p_sort_by text default 'created_at',
  p_sort_direction text default 'desc',
  p_email_status text default 'all'
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_search text := lower(trim(coalesce(p_search, '')));
  v_total bigint;
  v_customers jsonb;
begin
  if p_page is null or p_page < 1 or p_page > 100000 then
    raise exception 'Invalid customer page';
  end if;
  if p_page_size is null or p_page_size < 1 or p_page_size > 100 then
    raise exception 'Invalid customer page size';
  end if;
  if length(coalesce(p_search, '')) > 100 then
    raise exception 'Customer search is too long';
  end if;
  if p_sort_by is null or p_sort_by not in ('created_at', 'email', 'name') then
    raise exception 'Invalid customer sort field';
  end if;
  if p_sort_direction is null or p_sort_direction not in ('asc', 'desc') then
    raise exception 'Invalid customer sort direction';
  end if;
  if p_email_status is null or p_email_status not in ('all', 'verified', 'pending') then
    raise exception 'Invalid customer email status filter';
  end if;

  select count(*) into v_total
  from auth.users u
  where v_search = ''
     or position(v_search in lower(coalesce(u.email, ''))) > 0
     or position(v_search in lower(coalesce(u.phone, ''))) > 0
     or position(v_search in lower(coalesce(u.raw_user_meta_data->>'full_name', ''))) > 0)
    and (p_email_status = 'all'
      or (p_email_status = 'verified' and u.email_confirmed_at is not null)
      or (p_email_status = 'pending' and u.email_confirmed_at is null));

  select coalesce(jsonb_agg(to_jsonb(rows) - 'sort_name'), '[]'::jsonb)
    into v_customers
  from (
    select
      u.id,
      coalesce(u.raw_user_meta_data->>'full_name', '') as name,
      coalesce(u.email, '') as email,
      coalesce(u.raw_user_meta_data->>'phone', u.phone, '') as phone,
      u.created_at,
      u.email_confirmed_at,
      u.last_sign_in_at,
      lower(coalesce(u.raw_user_meta_data->>'full_name', '')) as sort_name
    from auth.users u
    where v_search = ''
       or position(v_search in lower(coalesce(u.email, ''))) > 0
       or position(v_search in lower(coalesce(u.phone, ''))) > 0
       or position(v_search in lower(coalesce(u.raw_user_meta_data->>'full_name', ''))) > 0)
      and (p_email_status = 'all'
        or (p_email_status = 'verified' and u.email_confirmed_at is not null)
        or (p_email_status = 'pending' and u.email_confirmed_at is null))
    order by
      case when p_sort_by = 'created_at' and p_sort_direction = 'asc' then u.created_at end asc nulls last,
      case when p_sort_by = 'created_at' and p_sort_direction = 'desc' then u.created_at end desc nulls last,
      case when p_sort_by = 'email' and p_sort_direction = 'asc' then lower(coalesce(u.email, '')) end asc,
      case when p_sort_by = 'email' and p_sort_direction = 'desc' then lower(coalesce(u.email, '')) end desc,
      case when p_sort_by = 'name' and p_sort_direction = 'asc' then lower(coalesce(u.raw_user_meta_data->>'full_name', '')) end asc,
      case when p_sort_by = 'name' and p_sort_direction = 'desc' then lower(coalesce(u.raw_user_meta_data->>'full_name', '')) end desc,
      u.id asc
    limit p_page_size
    offset ((p_page - 1) * p_page_size)
  ) rows;

  return jsonb_build_object(
    'customers', v_customers,
    'total', v_total,
    'page', p_page,
    'page_size', p_page_size,
    'total_pages', ceil(v_total::numeric / p_page_size)::integer
  );
end;
$function$;

revoke all on function public.admin_list_customers(integer, integer, text, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_list_customers(integer, integer, text, text, text, text) to service_role;
 or p_limit is null or p_limit < 1 or p_limit > 10 then
    raise exception 'Invalid tracking rate-limit request';
  end if;

  insert into public.order_tracking_rate_limits(key_hash, window_started_at, attempt_count, updated_at)
  values (p_key_hash, now(), 1, now())
  on conflict (key_hash) do update
    set window_started_at = case
          when public.order_tracking_rate_limits.window_started_at <= now() - interval '15 minutes'
            then now()
          else public.order_tracking_rate_limits.window_started_at
        end,
        attempt_count = case
          when public.order_tracking_rate_limits.window_started_at <= now() - interval '15 minutes'
            then 1
          else least(public.order_tracking_rate_limits.attempt_count + 1, 11)
        end,
        updated_at = now()
  returning window_started_at, attempt_count
    into v_window_started_at, v_attempt_count;

  -- Bound table growth without retaining raw IP addresses.
  delete from public.order_tracking_rate_limits
    where updated_at < now() - interval '24 hours'
      and key_hash <> p_key_hash;

  v_retry_after := greatest(1, ceil(extract(epoch from (v_window_started_at + interval '15 minutes' - now())))::integer);
  return jsonb_build_object(
    'allowed', v_attempt_count <= 10,
    'remaining', greatest(0, 10 - v_attempt_count),
    'retry_after', case when v_attempt_count > 10 then v_retry_after else 0 end
  );
end;
$function$;

revoke all on function public.consume_order_tracking_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_order_tracking_rate_limit(text) to service_role;

create or replace function public.admin_list_customers(
  p_page integer default 1,
  p_page_size integer default 25,
  p_search text default '',
  p_sort_by text default 'created_at',
  p_sort_direction text default 'desc'
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_search text := lower(trim(coalesce(p_search, '')));
  v_total bigint;
  v_customers jsonb;
begin
  if p_page is null or p_page < 1 or p_page > 100000 then
    raise exception 'Invalid customer page';
  end if;
  if p_page_size is null or p_page_size < 1 or p_page_size > 100 then
    raise exception 'Invalid customer page size';
  end if;
  if length(coalesce(p_search, '')) > 100 then
    raise exception 'Customer search is too long';
  end if;
  if p_sort_by not in ('created_at', 'email', 'name') then
    raise exception 'Invalid customer sort field';
  end if;
  if p_sort_direction not in ('asc', 'desc') then
    raise exception 'Invalid customer sort direction';
  end if;

  select count(*) into v_total
  from auth.users u
  where v_search = ''
     or position(v_search in lower(coalesce(u.email, ''))) > 0
     or position(v_search in lower(coalesce(u.phone, ''))) > 0
     or position(v_search in lower(coalesce(u.raw_user_meta_data->>'full_name', ''))) > 0;

  select coalesce(jsonb_agg(to_jsonb(rows) - 'sort_name'), '[]'::jsonb)
    into v_customers
  from (
    select
      u.id,
      coalesce(u.raw_user_meta_data->>'full_name', '') as name,
      coalesce(u.email, '') as email,
      coalesce(u.raw_user_meta_data->>'phone', u.phone, '') as phone,
      u.created_at,
      u.email_confirmed_at,
      u.last_sign_in_at,
      lower(coalesce(u.raw_user_meta_data->>'full_name', '')) as sort_name
    from auth.users u
    where v_search = ''
       or position(v_search in lower(coalesce(u.email, ''))) > 0
       or position(v_search in lower(coalesce(u.phone, ''))) > 0
       or position(v_search in lower(coalesce(u.raw_user_meta_data->>'full_name', ''))) > 0
    order by
      case when p_sort_by = 'created_at' and p_sort_direction = 'asc' then u.created_at end asc nulls last,
      case when p_sort_by = 'created_at' and p_sort_direction = 'desc' then u.created_at end desc nulls last,
      case when p_sort_by = 'email' and p_sort_direction = 'asc' then lower(coalesce(u.email, '')) end asc,
      case when p_sort_by = 'email' and p_sort_direction = 'desc' then lower(coalesce(u.email, '')) end desc,
      case when p_sort_by = 'name' and p_sort_direction = 'asc' then lower(coalesce(u.raw_user_meta_data->>'full_name', '')) end asc,
      case when p_sort_by = 'name' and p_sort_direction = 'desc' then lower(coalesce(u.raw_user_meta_data->>'full_name', '')) end desc,
      u.id asc
    limit p_page_size
    offset ((p_page - 1) * p_page_size)
  ) rows;

  return jsonb_build_object(
    'customers', v_customers,
    'total', v_total,
    'page', p_page,
    'page_size', p_page_size,
    'total_pages', ceil(v_total::numeric / p_page_size)::integer
  );
end;
$function$;

revoke all on function public.admin_list_customers(integer, integer, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_list_customers(integer, integer, text, text, text) to service_role;
