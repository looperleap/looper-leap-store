#!/usr/bin/env bash
set -euo pipefail

# Creates two isolated disposable PostgreSQL databases on the CI service.
# No Supabase URL, project reference, Local Supabase instance or user database is used.
: "${PGHOST:=127.0.0.1}"
: "${PGPORT:=5432}"
: "${PGUSER:=postgres}"
: "${PGDATABASE:=postgres}"
export PGHOST PGPORT PGUSER PGDATABASE
export PGPASSWORD="${POSTGRES_PASSWORD:-${PGPASSWORD:-postgres}}"

DB_ONE="looper_cod_idem_one_${GITHUB_RUN_ID:-local}_${RANDOM}_${RANDOM}"
DB_TWO="looper_cod_idem_two_${GITHUB_RUN_ID:-local}_${RANDOM}_${RANDOM}"
cleanup() {
  dropdb --if-exists --force "$DB_ONE" >/dev/null 2>&1 || true
  dropdb --if-exists --force "$DB_TWO" >/dev/null 2>&1 || true
  rm -f /tmp/looper-cod-idem-one.out /tmp/looper-cod-idem-two.out "${DUMP_ONE:-}" "${DUMP_TWO:-}" "${NORMALIZED_ONE:-}" "${NORMALIZED_TWO:-}"
}
trap cleanup EXIT

MIGRATIONS=(
  "20261213_001_base_store_tables.sql"
  "20261216_global_catalogue_pricing.sql"
  "20261216_product_image_gallery.sql"
  "20261216_public_catalogue_column_grants.sql"
  "20261216_security_hardening.sql"
  "20261216_size_wise_inventory.sql"
  "20261217190000_stage12_coupons_marketing.sql"
  "20261217193000_stage11_order_cancellation.sql"
  "20261217194000_stage10_india_razorpay_payments.sql"
  "20261217195000_stage13_gst_invoices.sql"
  "20261217200000_stage14_returns_refunds.sql"
  "20261217201000_stage10_1_razorpay_hardening.sql"
  "20261217_remove_duplicate_indexes.sql"
  "20261218220000_stage10_2_checkout_reservation_first.sql"
  "20261218230000_stage01_api_protections.sql"
  "20261218240000_stage12_online_coupon_reservations.sql"
  "20261218250000_stage01_product_gallery_cas.sql"
  "20261219070000_public_storefront_products_view.sql"
  "20261221150000_cod_checkout_idempotency.sql"
)

bootstrap() {
  local db="$1"
  createdb "$db"
  psql -X -v ON_ERROR_STOP=1 -d "$db" <<'SQL'
do $roles$
begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end
$roles$;
create schema extensions;
create extension if not exists pgcrypto with schema extensions;
create schema auth;
create table auth.users (
  id uuid primary key, email text, phone text, created_at timestamptz not null default now(),
  email_confirmed_at timestamptz, last_sign_in_at timestamptz,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create schema storage;
create table storage.buckets (
  id text primary key, name text not null, public boolean not null default false,
  file_size_limit bigint, allowed_mime_types text[]
);
SQL
  for migration in "${MIGRATIONS[@]}"; do
    psql -X -q -v ON_ERROR_STOP=1 -d "$db" -f "supabase/migrations/$migration"
  done
}

bootstrap "$DB_ONE"
bootstrap "$DB_TWO"

DUMP_ONE="/tmp/looper-cod-schema-one-${GITHUB_RUN_ID:-local}.sql"
DUMP_TWO="/tmp/looper-cod-schema-two-${GITHUB_RUN_ID:-local}.sql"
NORMALIZED_ONE="${DUMP_ONE}.normalized"
NORMALIZED_TWO="${DUMP_TWO}.normalized"
pg_dump --schema-only --no-owner --no-acl "$DB_ONE" > "$DUMP_ONE"
pg_dump --schema-only --no-owner --no-acl "$DB_TWO" > "$DUMP_TWO"
# pg_dump 18 adds a fresh random psql \restrict token to every dump. Remove
# only those client-side guard lines before comparing actual schema definitions.
sed -E '/^\\(un)?restrict[[:space:]]/d' "$DUMP_ONE" > "$NORMALIZED_ONE"
sed -E '/^\\(un)?restrict[[:space:]]/d' "$DUMP_TWO" > "$NORMALIZED_TWO"
HASH_ONE="$(sha256sum "$NORMALIZED_ONE" | awk '{print $1}')"
HASH_TWO="$(sha256sum "$NORMALIZED_TWO" | awk '{print $1}')"
if [[ "$HASH_ONE" != "$HASH_TWO" ]]; then
  echo "Independent disposable databases produced different final schemas." >&2
  echo "DB one: $HASH_ONE" >&2
  echo "DB two: $HASH_TWO" >&2
  echo "First schema difference (up to 240 lines):" >&2
  diff -u "$NORMALIZED_ONE" "$NORMALIZED_TWO" | head -n 240 >&2 || true
  exit 1
fi
echo "Two independent disposable databases reached identical normalized final schema: $HASH_ONE"

psql -X -v ON_ERROR_STOP=1 -d "$DB_ONE" <<'SQL'
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000101','cod-one@example.test'),
 ('00000000-0000-4000-8000-000000000102','cod-two@example.test')
on conflict (id) do nothing;

do $test$
declare
  u1 uuid := '00000000-0000-4000-8000-000000000101';
  u2 uuid := '00000000-0000-4000-8000-000000000102';
  product_id uuid := '11111111-1111-4111-8111-111111111101';
  failed_product_id uuid := '11111111-1111-4111-8111-111111111102';
  coupon_product_id uuid := '11111111-1111-4111-8111-111111111103';
  k uuid := '22222222-2222-4222-8222-222222222201';
  failed_k uuid := '22222222-2222-4222-8222-222222222202';
  coupon_k uuid := '22222222-2222-4222-8222-222222222203';
  p jsonb;
  changed jsonb;
  changed_price jsonb;
  result_one jsonb;
  result_two jsonb;
  result_other_user jsonb;
  result_coupon jsonb;
  order_id uuid;
  rejected boolean := false;
begin
  insert into public.products(id,name,slug,category,mrp,sale_price,stock_qty,sizes,stock_by_size,is_active)
  values
   (product_id,'COD Idempotency Test','cod-idempotency-test','Baby',100,100,5,array['M'],jsonb_build_object('M',5),true),
   (failed_product_id,'COD Rollback Test','cod-rollback-test','Baby',100,100,0,array['M'],jsonb_build_object('M',0),true),
   (coupon_product_id,'COD Coupon Test','cod-coupon-test','Baby',200,200,3,array['M'],jsonb_build_object('M',3),true);

  p := jsonb_build_object(
    'user_id',u1,'customer_name','COD Integration Buyer','email','cod-one@example.test',
    'phone','9876543210','address','1 Test Street','city','Tiruppur',
    'state','Tamil Nadu','pincode','641601','payment_method','COD','status','Placed',
    'total_amount',100,'coupon_code',null,
    'items',jsonb_build_array(jsonb_build_object(
      'id',product_id,'slug','cod-idempotency-test','name','COD Idempotency Test',
      'category','Baby','size','M','quantity',1,'sale_price',100
    ))
  );

  result_one := public.place_cod_order_idempotent(p,k);
  result_two := public.place_cod_order_idempotent(p,k);
  if (result_one->>'replayed')::boolean is not false or (result_two->>'replayed')::boolean is not true then
    raise exception 'Same-user same-key replay flags are incorrect';
  end if;
  order_id := (result_one->'order'->>'id')::uuid;
  if order_id is distinct from (result_two->'order'->>'id')::uuid then
    raise exception 'Repeated COD request did not return the original order';
  end if;
  if (select count(*) from public.orders where id=order_id) <> 1
     or (select stock_qty from public.products where id=product_id) <> 4
     or (select stock_by_size->>'M' from public.products where id=product_id) <> '4' then
    raise exception 'Same-key retry created duplicate order or deducted stock more than once';
  end if;

  -- A server-refreshed catalogue price must not break lost-response replay.
  changed_price := jsonb_set(jsonb_set(p,'{total_amount}',to_jsonb(125)),
    '{items,0,sale_price}',to_jsonb(125));
  result_two := public.place_cod_order_idempotent(changed_price,k);
  if (result_two->>'replayed')::boolean is not true
     or (result_two->'order'->>'id')::uuid is distinct from order_id
     or (result_two->'order'->>'total_amount')::numeric <> 100 then
    raise exception 'Lost-response retry failed to replay original order after catalogue price change';
  end if;

  changed := jsonb_set(p,'{address}',to_jsonb('2 Changed Street'::text));
  begin
    perform public.place_cod_order_idempotent(changed,k);
  exception when others then
    if sqlerrm ilike '%checkout details changed%' then rejected := true; else raise; end if;
  end;
  if not rejected then raise exception 'Same key with changed payload was not rejected'; end if;

  -- A different authenticated customer may use the same UUID key without
  -- seeing or replaying the first customer's order.
  result_other_user := public.place_cod_order_idempotent(
    jsonb_set(p,'{user_id}',to_jsonb(u2::text)),k
  );
  if (result_other_user->>'replayed')::boolean is not false
     or (result_other_user->'order'->>'id')::uuid = order_id then
    raise exception 'Different customers were not isolated by user_id';
  end if;
  if (select count(*) from public.orders where items @> jsonb_build_array(jsonb_build_object('id',product_id))) <> 2
     or (select stock_qty from public.products where id=product_id) <> 3 then
    raise exception 'Cross-user key isolation order or stock count is incorrect';
  end if;

  -- A failing underlying order function must roll back the idempotency claim.
  changed := jsonb_set(p,'{items,0,id}',to_jsonb(failed_product_id::text));
  begin
    perform public.place_cod_order_idempotent(changed,failed_k);
  exception when others then
    if sqlerrm ilike '%only%' or sqlerrm ilike '%insufficient%' then rejected := true; else raise; end if;
  end;
  if not rejected then raise exception 'Out-of-stock order unexpectedly succeeded'; end if;
  if exists(select 1 from public.cod_checkout_requests where user_id=u1 and idempotency_key=failed_k) then
    raise exception 'Failed order left a permanently claimed idempotency key';
  end if;
  update public.products set stock_qty=1,stock_by_size=jsonb_build_object('M',1) where id=failed_product_id;
  result_two := public.place_cod_order_idempotent(changed,failed_k);
  if (result_two->>'replayed')::boolean is not false then
    raise exception 'Retry after rolled-back failed attempt did not create an order';
  end if;

  -- Coupon and non-coupon paths both pass through the same idempotency wrapper.
  insert into public.coupons(code,discount_type,discount_value,min_order,active,per_customer_limit,total_usage_limit)
  values('CODSAVE10','percent',10,0,true,2,10);
  changed := jsonb_set(p,'{items,0,id}',to_jsonb(coupon_product_id::text));
  changed := jsonb_set(changed,'{items,0,name}',to_jsonb('COD Coupon Test'::text));
  changed := jsonb_set(changed,'{items,0,slug}',to_jsonb('cod-coupon-test'::text));
  changed := jsonb_set(changed,'{items,0,sale_price}',to_jsonb(200));
  changed := jsonb_set(changed,'{total_amount}',to_jsonb(200));
  changed := jsonb_set(changed,'{coupon_code}',to_jsonb('CODSAVE10'::text));
  result_coupon := public.place_cod_order_idempotent(changed,coupon_k);
  if (result_coupon->'order'->>'discount_amount')::numeric <> 20
     or (select usage_count from public.coupons where code='CODSAVE10') <> 1
     or (select count(*) from public.coupon_redemptions cr where cr.order_id=(result_coupon->'order'->>'id')::uuid) <> 1 then
    raise exception 'Coupon COD order did not apply one discount/redemption';
  end if;
  result_two := public.place_cod_order_idempotent(changed,coupon_k);
  if (result_two->>'replayed')::boolean is not true
     or (select usage_count from public.coupons where code='CODSAVE10') <> 1
     or (select stock_qty from public.products where id=coupon_product_id) <> 2 then
    raise exception 'Coupon COD replay repeated coupon redemption or stock deduction';
  end if;

  -- Database function must be SECURITY DEFINER with a fixed search_path and
  -- executable only by service_role. Browser roles cannot read idempotency rows.
  if not (select prosecdef from pg_proc where oid='public.place_cod_order_idempotent(jsonb,uuid)'::regprocedure) then
    raise exception 'COD idempotency function is not SECURITY DEFINER';
  end if;
  if not exists(select 1 from pg_proc where oid='public.place_cod_order_idempotent(jsonb,uuid)'::regprocedure
    and proconfig @> array['search_path=public, pg_temp']) then
    raise exception 'COD idempotency function search_path is not pinned';
  end if;
  if has_function_privilege('anon','public.place_cod_order_idempotent(jsonb,uuid)','EXECUTE')
     or has_function_privilege('authenticated','public.place_cod_order_idempotent(jsonb,uuid)','EXECUTE')
     or not has_function_privilege('service_role','public.place_cod_order_idempotent(jsonb,uuid)','EXECUTE') then
    raise exception 'COD idempotency function execute grants are unsafe';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.cod_checkout_requests'::regclass)
     or has_table_privilege('anon','public.cod_checkout_requests','SELECT')
     or has_table_privilege('authenticated','public.cod_checkout_requests','SELECT') then
    raise exception 'COD idempotency request table RLS or browser grants are unsafe';
  end if;
end
$test$;
SQL

# Concurrent same-user, same-key calls: hold the first transaction open so the
# second request must wait on the unique key and then replay the committed order.
CONCURRENT_USER="00000000-0000-4000-8000-000000000102"
CONCURRENT_PRODUCT="11111111-1111-4111-8111-111111111104"
CONCURRENT_KEY="22222222-2222-4222-8222-222222222204"
psql -X -v ON_ERROR_STOP=1 -d "$DB_ONE" -c "insert into public.products(id,name,slug,category,mrp,sale_price,stock_qty,sizes,stock_by_size) values('$CONCURRENT_PRODUCT','COD Concurrent Test','cod-concurrent-test','Baby',50,50,5,array['M'],jsonb_build_object('M',5));"
CONCURRENT_PAYLOAD="jsonb_build_object('user_id','$CONCURRENT_USER','customer_name','Concurrent Buyer','email','cod-two@example.test','phone','9876543211','address','3 Test Street','city','Tiruppur','state','Tamil Nadu','pincode','641601','payment_method','COD','status','Placed','total_amount',50,'items',jsonb_build_array(jsonb_build_object('id','$CONCURRENT_PRODUCT','slug','cod-concurrent-test','name','COD Concurrent Test','category','Baby','size','M','quantity',1,'sale_price',50)))"
set +e
psql -X -qAt -v ON_ERROR_STOP=1 -d "$DB_ONE" > /tmp/looper-cod-idem-one.out 2>&1 <<SQL &
begin;
select (r->'order'->>'id') || '|' || (r->>'replayed')
from (select public.place_cod_order_idempotent($CONCURRENT_PAYLOAD,'$CONCURRENT_KEY') r) s;
select pg_sleep(2);
commit;
SQL
PID_ONE=$!
sleep 0.25
psql -X -qAt -v ON_ERROR_STOP=1 -d "$DB_ONE" > /tmp/looper-cod-idem-two.out 2>&1 <<SQL &
select (r->'order'->>'id') || '|' || (r->>'replayed')
from (select public.place_cod_order_idempotent($CONCURRENT_PAYLOAD,'$CONCURRENT_KEY') r) s;
SQL
PID_TWO=$!
wait "$PID_ONE"; STATUS_ONE=$?
wait "$PID_TWO"; STATUS_TWO=$?
set -e
if [[ "$STATUS_ONE" -ne 0 || "$STATUS_TWO" -ne 0 ]]; then
  cat /tmp/looper-cod-idem-one.out /tmp/looper-cod-idem-two.out >&2
  echo "Concurrent COD idempotency requests failed." >&2
  exit 1
fi
LINE_ONE="$(grep -E '^[0-9a-f-]{36}\|' /tmp/looper-cod-idem-one.out | tail -n 1)"
LINE_TWO="$(grep -E '^[0-9a-f-]{36}\|' /tmp/looper-cod-idem-two.out | tail -n 1)"
if [[ -z "$LINE_ONE" || -z "$LINE_TWO" || "${LINE_ONE%%|*}" != "${LINE_TWO%%|*}" ]]; then
  echo "Concurrent same-key requests did not return the same order." >&2
  cat /tmp/looper-cod-idem-one.out /tmp/looper-cod-idem-two.out >&2
  exit 1
fi
test "$(psql -X -At -d "$DB_ONE" -c "select count(*) from public.orders where items @> jsonb_build_array(jsonb_build_object('id','$CONCURRENT_PRODUCT'));")" = "1"
test "$(psql -X -At -d "$DB_ONE" -c "select stock_qty from public.products where id='$CONCURRENT_PRODUCT';")" = "4"
test "$(psql -X -At -d "$DB_ONE" -c "select stock_by_size->>'M' from public.products where id='$CONCURRENT_PRODUCT';")" = "4"

echo "COD idempotency PostgreSQL integration tests passed: same-key replay, changed-payload rejection, cross-user isolation, rollback/retry, coupon/non-coupon, concurrent duplicate serialization, single stock deduction and privilege/RLS checks."
