#!/usr/bin/env bash
set -euo pipefail
export PGPASSWORD=postgres
export PGHOST="${PGHOST:-127.0.0.1}" PGPORT="${PGPORT:-5432}" PGUSER="${PGUSER:-postgres}"
DB="stage12_coupon_concurrency_test"
createdb "$DB"
trap 'dropdb --if-exists "$DB"' EXIT
export PGDATABASE="$DB"

psql -X -q -v ON_ERROR_STOP=1 -f scripts/stage11-14-postgres-setup.sql
psql -X -q -v ON_ERROR_STOP=1 -f supabase/migrations/20261217190000_stage12_coupons_marketing.sql
USER_ONE="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
USER_TWO="cccccccc-cccc-4ccc-8ccc-cccccccccccc"
PRODUCT="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
psql -X -q -v ON_ERROR_STOP=1 -c "insert into products(id,name,slug,category,sale_price,mrp,stock_qty,sizes)
values('$PRODUCT','Concurrency Set','concurrency-set','Baby',100,120,10,array['M']);
insert into coupons(code,discount_type,discount_value,min_order,active,total_usage_limit,per_customer_limit)
values('LASTONE','percent',10,50,true,1,1);"

ORDER_ONE=$(python3 -c 'import json,sys; print(json.dumps({"user_id":sys.argv[1],"customer_name":"Buyer One","email":"one@example.com","phone":"9876543210","address":"Test Street","city":"Tiruppur","state":"Tamil Nadu","pincode":"641601","items":[{"id":sys.argv[2],"size":"M","quantity":1}]}))' "$USER_ONE" "$PRODUCT")
ORDER_TWO=$(python3 -c 'import json,sys; print(json.dumps({"user_id":sys.argv[1],"customer_name":"Buyer Two","email":"two@example.com","phone":"9876543211","address":"Test Street","city":"Tiruppur","state":"Tamil Nadu","pincode":"641601","items":[{"id":sys.argv[2],"size":"M","quantity":1}]}))' "$USER_TWO" "$PRODUCT")

(
  psql -X -q -v ON_ERROR_STOP=1 -c "begin; select public.place_order_with_stock_and_coupon('$ORDER_ONE'::jsonb,'LASTONE'); select pg_sleep(2); commit;" >/tmp/coupon-concurrency-first.out
) &
FIRST_PID=$!
sleep 0.3
if psql -X -q -v ON_ERROR_STOP=1 -c "select public.place_order_with_stock_and_coupon('$ORDER_TWO'::jsonb,'LASTONE');" >/tmp/coupon-concurrency-second.out 2>&1; then
  echo "Concurrent redemption exceeded the one-use coupon limit" >&2
  wait "$FIRST_PID"
  exit 1
fi
wait "$FIRST_PID"

test "$(psql -X -q -A -t -c "select usage_count from coupons where code='LASTONE';")" = "1"
test "$(psql -X -q -A -t -c "select count(*) from coupon_redemptions r join coupons c on c.id=r.coupon_id where c.code='LASTONE';")" = "1"
test "$(psql -X -q -A -t -c "select count(*) from orders where items @> jsonb_build_array(jsonb_build_object('id','$PRODUCT'));")" = "1"
test "$(psql -X -q -A -t -c "select stock_qty from products where id='$PRODUCT';")" = "9"

if psql -X -q -v ON_ERROR_STOP=1 -c "select public.place_order_with_stock_and_coupon('$ORDER_ONE'::jsonb,'LASTONE');" >/tmp/coupon-concurrency-duplicate.out 2>&1; then
  echo "Duplicate customer redemption unexpectedly succeeded" >&2
  exit 1
fi
test "$(psql -X -q -A -t -c "select usage_count from coupons where code='LASTONE';")" = "1"
test "$(psql -X -q -A -t -c "select stock_qty from products where id='$PRODUCT';")" = "9"
echo "Stage 12 coupon concurrency, duplicate-request and stock-consistency checks passed."
