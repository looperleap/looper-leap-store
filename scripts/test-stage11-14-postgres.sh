#!/usr/bin/env bash
set -euo pipefail
export PGPASSWORD="${POSTGRES_PASSWORD:-postgres}"
export PGHOST="${PGHOST:-127.0.0.1}" PGPORT="${PGPORT:-5432}" PGUSER="${PGUSER:-postgres}"
createdb stage11_14_test
export PGDATABASE=stage11_14_test
PSQL=(psql -X -q -v ON_ERROR_STOP=1 -A -t)
"${PSQL[@]}" -f scripts/stage11-14-postgres-setup.sql
"${PSQL[@]}" -f supabase/migrations/20261217193000_stage11_order_cancellation.sql
"${PSQL[@]}" -f supabase/migrations/20261217190000_stage12_coupons_marketing.sql
"${PSQL[@]}" -f supabase/migrations/20261217200000_stage14_returns_refunds.sql

USER_ID="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
PRODUCT_CANCEL="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
ORDER_CANCEL="11111111-1111-4111-8111-111111111111"
PRODUCT_ONLINE="cccccccc-cccc-4ccc-8ccc-cccccccccccc"
ORDER_ONLINE="22222222-2222-4222-8222-222222222222"
PRODUCT_COUPON="dddddddd-dddd-4ddd-8ddd-dddddddddddd"
"${PSQL[@]}" -c "insert into products(id,name,slug,category,sale_price,mrp,stock_qty,sizes) values
('$PRODUCT_CANCEL','Cancel Set','cancel-set','Baby',100,120,8,array['M']),
('$PRODUCT_ONLINE','Online Set','online-set','Baby',100,120,5,array['M']),
('$PRODUCT_COUPON','Coupon Set','coupon-set','Baby',100,120,10,array['M']);
insert into orders(id,user_id,status,payment_method,payment_status,items,total_amount)
values
('$ORDER_CANCEL','$USER_ID','Placed','COD','Pending','[{\"id\":\"$PRODUCT_CANCEL\",\"size\":\"M\",\"quantity\":2}]'::jsonb,200),
('$ORDER_ONLINE','$USER_ID','Packed','ONLINE','Paid','[{\"id\":\"$PRODUCT_ONLINE\",\"size\":\"M\",\"quantity\":1}]'::jsonb,100);"

CANCEL=$("${PSQL[@]}" -c "select public.cancel_order_and_restore_stock('$ORDER_CANCEL','$USER_ID');")
python3 - "$CANCEL" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['status']=='Cancelled'
PY
test "$("${PSQL[@]}" -c "select stock_qty from products where id='$PRODUCT_CANCEL';")" = "10"
if "${PSQL[@]}" -c "select public.cancel_order_and_restore_stock('$ORDER_CANCEL','$USER_ID');" >/tmp/cancel-duplicate.out 2>&1; then
  echo "Duplicate cancellation unexpectedly succeeded" >&2; exit 1
fi
if "${PSQL[@]}" -c "select public.cancel_order_and_restore_stock('$ORDER_ONLINE','$USER_ID');" >/tmp/cancel-online.out 2>&1; then
  echo "Online paid order cancellation unexpectedly succeeded" >&2; exit 1
fi
test "$("${PSQL[@]}" -c "select stock_qty from products where id='$PRODUCT_ONLINE';")" = "5"

# Race two cancellation requests for the same COD order. The order row lock
# must serialize them and inventory must be restored exactly once.
RACE_CANCEL_ORDER="44444444-4444-4444-8444-444444444444"
"${PSQL[@]}" -c "update products set stock_qty=8 where id='$PRODUCT_CANCEL';
insert into orders(id,user_id,status,payment_method,payment_status,items,total_amount)
values('$RACE_CANCEL_ORDER','$USER_ID','Placed','COD','Pending',
jsonb_build_array(jsonb_build_object('id','$PRODUCT_CANCEL','size','M','quantity',2)),200);"
set +e
"${PSQL[@]}" -c "select public.cancel_order_and_restore_stock('$RACE_CANCEL_ORDER','$USER_ID');" >/tmp/cancel-race-one.out 2>&1 &
CANCEL_ONE_PID=$!
"${PSQL[@]}" -c "select public.cancel_order_and_restore_stock('$RACE_CANCEL_ORDER','$USER_ID');" >/tmp/cancel-race-two.out 2>&1 &
CANCEL_TWO_PID=$!
wait "$CANCEL_ONE_PID"; CANCEL_ONE_STATUS=$?
wait "$CANCEL_TWO_PID"; CANCEL_TWO_STATUS=$?
set -e
if [[ $(( (CANCEL_ONE_STATUS == 0) + (CANCEL_TWO_STATUS == 0) )) -ne 1 ]]; then
  echo "Concurrent cancellation must have exactly one successful request" >&2; exit 1
fi
test "$("${PSQL[@]}" -c "select status from orders where id='$RACE_CANCEL_ORDER';")" = "Cancelled"
test "$("${PSQL[@]}" -c "select stock_qty from products where id='$PRODUCT_CANCEL';")" = "10"

"${PSQL[@]}" -c "insert into coupons(code,discount_type,discount_value,min_order,active) values('SAVE10','percent',10,50,true);"
QUOTE=$("${PSQL[@]}" -c "select public.quote_coupon('SAVE10','$USER_ID','buyer@example.com',200,'[{\"id\":\"$PRODUCT_COUPON\",\"category\":\"Baby\",\"sale_price\":100,\"quantity\":2}]'::jsonb);")
python3 - "$QUOTE" <<'PY'
import json,sys
v=json.loads(sys.argv[1])
assert v['valid'] is True and float(v['discount_amount'])==20.0 and float(v['final_total'])==180.0,v
PY
ORDER_RESULT=$("${PSQL[@]}" -c "select public.place_order_with_stock_and_coupon('{\"user_id\":\"$USER_ID\",\"customer_name\":\"CI Buyer\",\"email\":\"buyer@example.com\",\"phone\":\"9876543210\",\"address\":\"Test Street\",\"city\":\"Tiruppur\",\"state\":\"Tamil Nadu\",\"pincode\":\"641601\",\"items\":[{\"id\":\"$PRODUCT_COUPON\",\"size\":\"M\",\"quantity\":2}]}'::jsonb,'SAVE10');")
python3 - "$ORDER_RESULT" <<'PY'
import json,sys
v=json.loads(sys.argv[1])
assert float(v['total_amount'])==180.0 and float(v['discount_amount'])==20.0 and v['coupon_code']=='SAVE10',v
PY
COUPON_ORDER_ID=$(python3 - "$ORDER_RESULT" <<'PY'
import json,sys
print(json.loads(sys.argv[1])['id'])
PY
)
test "$("${PSQL[@]}" -c "select stock_qty from products where id='$PRODUCT_COUPON';")" = "8"
test "$("${PSQL[@]}" -c "select usage_count from coupons where code='SAVE10';")" = "1"
test "$("${PSQL[@]}" -c "select count(*) from coupon_redemptions where order_id='$COUPON_ORDER_ID';")" = "1"
if "${PSQL[@]}" -c "select public.place_order_with_stock_and_coupon('{\"user_id\":\"$USER_ID\",\"customer_name\":\"CI Buyer\",\"email\":\"buyer@example.com\",\"phone\":\"9876543210\",\"address\":\"Test Street\",\"city\":\"Tiruppur\",\"state\":\"Tamil Nadu\",\"pincode\":\"641601\",\"items\":[{\"id\":\"$PRODUCT_COUPON\",\"size\":\"M\",\"quantity\":1}]}'::jsonb,'SAVE10');" >/tmp/coupon-duplicate.out 2>&1; then
  echo "Per-customer coupon limit unexpectedly allowed a second redemption" >&2; exit 1
fi
test "$("${PSQL[@]}" -c "select stock_qty from products where id='$PRODUCT_COUPON';")" = "8"

# Stage 14 return uniqueness and refund settlement constraints.
"${PSQL[@]}" -c "insert into order_returns(order_id,customer_phone,reason,status) values('$COUPON_ORDER_ID','9876543210','The product arrived damaged.','Requested');"
"${PSQL[@]}" -c "update order_returns set status='Refunded',refund_amount=180,refund_method='UPI',refund_reference='CI-REF-1001',refund_processed_at=now() where order_id='$COUPON_ORDER_ID';"
"${PSQL[@]}" -c "insert into orders(id,items,total_amount,status) values('33333333-3333-4333-8333-333333333333','[]'::jsonb,0,'Delivered');"
if "${PSQL[@]}" -c "insert into order_returns(order_id,customer_phone,reason,status) values('$COUPON_ORDER_ID','9876543210','Duplicate return request','Requested');" >/tmp/return-duplicate.out 2>&1; then
  echo "Duplicate return request unexpectedly succeeded" >&2; exit 1
fi
if "${PSQL[@]}" -c "insert into order_returns(order_id,customer_phone,reason,status,refund_reference) values('33333333-3333-4333-8333-333333333333','9876543210','Refund without settlement fields','Refunded','CI-REF-INVALID');" >/tmp/return-invalid-refund.out 2>&1; then
  echo "Refunded status without required settlement data unexpectedly succeeded" >&2; exit 1
fi

# Race two return requests for one Delivered order. The unique order index
# must prevent duplicate return records even when both API requests pre-check.
RACE_RETURN_ORDER="55555555-5555-4555-8555-555555555555"
"${PSQL[@]}" -c "insert into orders(id,items,total_amount,status) values('$RACE_RETURN_ORDER','[]'::jsonb,100,'Delivered');"
set +e
"${PSQL[@]}" -c "insert into order_returns(order_id,customer_phone,reason,status) values('$RACE_RETURN_ORDER','9876543210','Concurrent return request one','Requested');" >/tmp/return-race-one.out 2>&1 &
RETURN_ONE_PID=$!
"${PSQL[@]}" -c "insert into order_returns(order_id,customer_phone,reason,status) values('$RACE_RETURN_ORDER','9876543210','Concurrent return request two','Requested');" >/tmp/return-race-two.out 2>&1 &
RETURN_TWO_PID=$!
wait "$RETURN_ONE_PID"; RETURN_ONE_STATUS=$?
wait "$RETURN_TWO_PID"; RETURN_TWO_STATUS=$?
set -e
if [[ $(( (RETURN_ONE_STATUS == 0) + (RETURN_TWO_STATUS == 0) )) -ne 1 ]]; then
  echo "Concurrent return requests must produce exactly one record" >&2; exit 1
fi
test "$("${PSQL[@]}" -c "select count(*) from order_returns where order_id='$RACE_RETURN_ORDER';")" = "1"

# A refund reference must be globally unique to prevent duplicate settlement records.
if "${PSQL[@]}" -c "insert into order_returns(order_id,customer_phone,reason,status,refund_amount,refund_method,refund_reference,refund_processed_at)
values('$RACE_RETURN_ORDER','9876543210','Duplicate refund reference','Refunded',100,'UPI','CI-REF-1001',now());" >/tmp/refund-reference-duplicate.out 2>&1; then
  echo "Duplicate refund reference unexpectedly succeeded" >&2; exit 1
fi

# Race two separate return settlements with the same external reference.
# The unique reference constraint must allow only one settlement record.
ORDER_REF_ONE="77777777-7777-4777-8777-777777777777"
ORDER_REF_TWO="88888888-8888-4888-8888-888888888888"
"${PSQL[@]}" -c "insert into orders(id,items,total_amount,status) values
('$ORDER_REF_ONE','[]'::jsonb,100,'Delivered'),
('$ORDER_REF_TWO','[]'::jsonb,100,'Delivered');
insert into order_returns(order_id,customer_phone,reason,status) values
('$ORDER_REF_ONE','9876543210','Refund settlement race one','Received'),
('$ORDER_REF_TWO','9876543211','Refund settlement race two','Received');"
set +e
"${PSQL[@]}" -c "update order_returns set status='Refunded',refund_amount=100,refund_method='UPI',refund_reference='CI-REF-RACE',refund_processed_at=now() where order_id='$ORDER_REF_ONE' and status='Received';" >/tmp/refund-race-one.out 2>&1 &
REFUND_ONE_PID=$!
"${PSQL[@]}" -c "update order_returns set status='Refunded',refund_amount=100,refund_method='UPI',refund_reference='CI-REF-RACE',refund_processed_at=now() where order_id='$ORDER_REF_TWO' and status='Received';" >/tmp/refund-race-two.out 2>&1 &
REFUND_TWO_PID=$!
wait "$REFUND_ONE_PID"; REFUND_ONE_STATUS=$?
wait "$REFUND_TWO_PID"; REFUND_TWO_STATUS=$?
set -e
if [[ $(( (REFUND_ONE_STATUS == 0) + (REFUND_TWO_STATUS == 0) )) -ne 1 ]]; then
  echo "Concurrent duplicate refund reference must have exactly one successful settlement" >&2; exit 1
fi
test "$("${PSQL[@]}" -c "select count(*) from order_returns where status='Refunded' and refund_reference='CI-REF-RACE';")" = "1"

echo "Stage 11, 12 and 14 PostgreSQL integration checks passed."
