#!/usr/bin/env bash
set -euo pipefail

: "${PGHOST:=127.0.0.1}"
: "${PGPORT:=5432}"
: "${PGUSER:=postgres}"
: "${PGDATABASE:=postgres}"
export PGHOST PGPORT PGUSER PGDATABASE
export PGPASSWORD="${POSTGRES_PASSWORD:-${PGPASSWORD:-postgres}}"

DB_NAME="looper_stage01_api_${GITHUB_RUN_ID:-local}_$$_${RANDOM}"
cleanup() { dropdb --if-exists --force "$DB_NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT

createdb "$DB_NAME"
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" <<'SQL'
do $roles$
begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end
$roles$;
create schema auth;
create table auth.users (
  id uuid primary key,
  email text,
  phone text,
  created_at timestamptz not null default now(),
  email_confirmed_at timestamptz,
  last_sign_in_at timestamptz,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
SQL

psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -f supabase/migrations/20261218230000_stage01_api_protections.sql

psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" <<'SQL'
insert into auth.users(id,email,phone,created_at,email_confirmed_at,raw_user_meta_data) values
('00000000-0000-4000-8000-000000000001','anand@example.in','9876543210','2026-01-01T00:00:00Z','2026-01-02T00:00:00Z','{"full_name":"Anand Kumar"}'),
('00000000-0000-4000-8000-000000000002','bala@example.in',null,'2026-02-01T00:00:00Z',null,'{"full_name":"Bala","phone":"9876543211"}'),
('00000000-0000-4000-8000-000000000003','chitra@example.in','9876543212','2026-03-01T00:00:00Z',null,'{"full_name":"Chitra"}');

do $assert$
declare
  v_result jsonb;
  v_index integer;
begin
  v_result := public.admin_list_customers(1,2,'','created_at','desc');
  if (v_result->>'total')::integer <> 3 or jsonb_array_length(v_result->'customers') <> 2 then
    raise exception 'Customer pagination total/page-size assertion failed: %', v_result;
  end if;
  if v_result->'customers'->0->>'email' <> 'chitra@example.in' then
    raise exception 'Stable created_at descending sort failed: %', v_result;
  end if;
  v_result := public.admin_list_customers(2,2,'','created_at','desc');
  if jsonb_array_length(v_result->'customers') <> 1 then
    raise exception 'Customer second-page assertion failed: %', v_result;
  end if;
  v_result := public.admin_list_customers(1,25,'anand','name','asc');
  if (v_result->>'total')::integer <> 1 or v_result->'customers'->0->>'email' <> 'anand@example.in' then
    raise exception 'Customer name/email search assertion failed: %', v_result;
  end if;
  v_result := public.admin_list_customers(1,25,'9876543211','created_at','desc');
  if (v_result->>'total')::integer <> 1 or v_result->'customers'->0->>'email' <> 'bala@example.in' then
    raise exception 'Customer phone search assertion failed: %', v_result;
  end if;

  v_result := public.admin_list_customers(1,25,'','email','asc');
  if v_result->'customers'->0->>'email' <> 'anand@example.in' then
    raise exception 'Email ascending sort assertion failed: %', v_result;
  end if;
  v_result := public.admin_list_customers(1,25,'','name','desc');
  if v_result->'customers'->0->>'name' <> 'Chitra' then
    raise exception 'Name descending sort assertion failed: %', v_result;
  end if;
  v_result := public.admin_list_customers(1,25,'','created_at','desc','verified');
  if (v_result->>'total')::integer <> 1 or v_result->'customers'->0->>'email' <> 'anand@example.in' then
    raise exception 'Verified customer filter assertion failed: %', v_result;
  end if;
  v_result := public.admin_list_customers(1,25,'','created_at','desc','pending');
  if (v_result->>'total')::integer <> 2 then
    raise exception 'Pending customer filter assertion failed: %', v_result;
  end if;

  for v_index in 1..11 loop
    v_result := public.consume_order_tracking_rate_limit(repeat('a',64),10);
    if v_index <= 10 and (v_result->>'allowed')::boolean is not true then
      raise exception 'Tracking request % should have been allowed: %', v_index, v_result;
    end if;
    if v_index = 11 and (v_result->>'allowed')::boolean is not false then
      raise exception 'Tracking request 11 should have been rate limited: %', v_result;
    end if;
  end loop;

  update public.order_tracking_rate_limits
    set window_started_at = now() - interval '16 minutes', attempt_count = 11, updated_at = now()
    where key_hash = repeat('a',64);
  v_result := public.consume_order_tracking_rate_limit(repeat('a',64),10);
  if (v_result->>'allowed')::boolean is not true or (v_result->>'remaining')::integer <> 9 then
    raise exception 'Tracking rate-limit window did not reset after 15 minutes: %', v_result;
  end if;

  for v_index in 1..6 loop
    v_result := public.consume_order_tracking_rate_limit(repeat('b',64),5);
    if v_index <= 5 and (v_result->>'allowed')::boolean is not true then
      raise exception 'Per-order tracking request % should have been allowed: %', v_index, v_result;
    end if;
    if v_index = 6 and (v_result->>'allowed')::boolean is not false then
      raise exception 'Per-order tracking request 6 should have been rate limited: %', v_result;
    end if;
  end loop;

  if has_function_privilege('anon','public.consume_order_tracking_rate_limit(text,integer)','EXECUTE')
     or has_function_privilege('authenticated','public.consume_order_tracking_rate_limit(text,integer)','EXECUTE')
     or not has_function_privilege('service_role','public.consume_order_tracking_rate_limit(text,integer)','EXECUTE') then
    raise exception 'Tracking RPC grants are not service_role-only';
  end if;
  if has_function_privilege('anon','public.admin_list_customers(integer,integer,text,text,text,text)','EXECUTE')
     or has_function_privilege('authenticated','public.admin_list_customers(integer,integer,text,text,text,text)','EXECUTE')
     or not has_function_privilege('service_role','public.admin_list_customers(integer,integer,text,text,text,text)','EXECUTE') then
    raise exception 'Admin customer RPC grants are not service_role-only';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.order_tracking_rate_limits'::regclass) then
    raise exception 'Tracking rate-limit table RLS is not enabled';
  end if;
end
$assert$;
SQL

echo "PASS: customer pagination, stable sorting, search and filtering RPC"
echo "PASS: order tracking IP (10) and per-order (5) 15-minute atomic limits and service_role-only grants"
echo "PASS: disposable database cleanup is armed"
