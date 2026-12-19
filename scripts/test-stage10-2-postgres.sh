#!/usr/bin/env bash
set -euo pipefail
export PGPASSWORD="${POSTGRES_PASSWORD:-postgres}"
PSQL=(psql -h "${PGHOST:-127.0.0.1}" -p "${PGPORT:-5432}" -U "${PGUSER:-postgres}" -d "${PGDATABASE:-postgres}" -X -q -v ON_ERROR_STOP=1 -A -t)
USER_ID="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
PRODUCT_ID="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
KEY_ONE="11111111-1111-4111-8111-111111111111"
KEY_TWO="22222222-2222-4222-8222-222222222222"
ORDER=$(cat <<JSON
{"user_id":"$USER_ID","customer_name":"CI Customer","email":"ci@example.com","phone":"9876543210","address":"Test Street","city":"Tiruppur","state":"Tamil Nadu","pincode":"641601","items":[{"id":"$PRODUCT_ID","size":"M","quantity":2}]}
JSON
)
AMOUNT=10000

"${PSQL[@]}" -f scripts/stage10-2-postgres-setup.sql
"${PSQL[@]}" -f supabase/migrations/20261217201000_stage10_1_razorpay_hardening.sql
"${PSQL[@]}" -f supabase/migrations/20261218220000_stage10_2_checkout_reservation_first.sql

# Concurrent requests with the same user/key: the first transaction holds the
# checkout-key row lock; the second must wait and then observe Creating/busy.
(
  { printf "begin; select public.begin_payment_checkout_attempt('$ORDER'::jsonb,$AMOUNT,'$KEY_ONE');\\n"; sleep 1.5; printf "commit;\\n"; } |
    "${PSQL[@]}" > /tmp/checkout-first.out
) &
FIRST_PID=$!
for attempt in $(seq 1 30); do
  if grep -q '"action": "create"' /tmp/checkout-first.out 2>/dev/null; then break; fi
  sleep 0.1
done
grep -q '"action": "create"' /tmp/checkout-first.out
"${PSQL[@]}" -c "select public.begin_payment_checkout_attempt('$ORDER'::jsonb,$AMOUNT,'$KEY_ONE');" > /tmp/checkout-second.out
wait "$FIRST_PID"
python3 - <<'PY'
import json
first=open('/tmp/checkout-first.out').read().strip().splitlines()
second=open('/tmp/checkout-second.out').read().strip().splitlines()
a=json.loads(next(x for x in first if x.startswith('{')))
b=json.loads(next(x for x in second if x.startswith('{')))
assert a['action']=='create', a
assert b['action']=='busy', b
PY
COUNT=$("${PSQL[@]}" -c "select count(*) from public.payment_intents;")
STOCK=$("${PSQL[@]}" -c "select stock_qty from public.products where id='$PRODUCT_ID';")
test "$COUNT" = "1"
test "$STOCK" = "8"

# A gateway failure releases the stock and returns the same checkout key to Failed.
TOKEN=$("${PSQL[@]}" -c "select reservation_token from public.payment_checkout_keys where user_id='$USER_ID' and checkout_key='$KEY_ONE';")
RELEASED=$("${PSQL[@]}" -c "select public.release_payment_checkout_reservation('$USER_ID','$KEY_ONE','$TOKEN');")
test "$RELEASED" = "t"
STOCK=$("${PSQL[@]}" -c "select stock_qty from public.products where id='$PRODUCT_ID';")
test "$STOCK" = "10"

# Retrying after gateway failure creates a fresh reservation; successful gateway
# creation finalizes the real order ID, and subsequent retry reuses that order.
RETRY=$("${PSQL[@]}" -c "select public.begin_payment_checkout_attempt('$ORDER'::jsonb,$AMOUNT,'$KEY_ONE');")
python3 - "$RETRY" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['action']=='create'
PY
TOKEN=$("${PSQL[@]}" -c "select reservation_token from public.payment_checkout_keys where user_id='$USER_ID' and checkout_key='$KEY_ONE';")
FINAL=$("${PSQL[@]}" -c "select public.complete_payment_checkout_attempt('$USER_ID','$KEY_ONE','$TOKEN','order_ci_success_01');")
python3 - "$FINAL" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['gateway_order_id']=='order_ci_success_01'
PY
REUSE=$("${PSQL[@]}" -c "select public.begin_payment_checkout_attempt('$ORDER'::jsonb,$AMOUNT,'$KEY_ONE');")
python3 - "$REUSE" <<'PY'
import json,sys
v=json.loads(sys.argv[1])
assert v['action']=='reuse' and v['gateway_order_id']=='order_ci_success_01',v
PY

CAPTURE_EVENT='{"payload":{"payment":{"entity":{"id":"pay_ci_success_01","order_id":"order_ci_success_01","amount":10000,"currency":"INR"}}}}'
CAPTURED=$("${PSQL[@]}" -c "select public.process_razorpay_webhook('evt_capture_01','payment.captured','$CAPTURE_EVENT'::jsonb);")
python3 - "$CAPTURED" <<'PY'
import json,sys
v=json.loads(sys.argv[1])
assert v['duplicate'] is False
PY
PAID_STATUS=$("${PSQL[@]}" -c "select status || ':' || gateway_payment_id from public.payment_intents where gateway_order_id='order_ci_success_01';")
test "$PAID_STATUS" = "Paid:pay_ci_success_01"
DUP_CAPTURE=$("${PSQL[@]}" -c "select public.process_razorpay_webhook('evt_capture_01','payment.captured','$CAPTURE_EVENT'::jsonb);")
python3 - "$DUP_CAPTURE" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['duplicate'] is True
PY
test "$("${PSQL[@]}" -c "select count(*) from payment_attempts where gateway_payment_id='pay_ci_success_01';")" = "1"
PAID_RETRY=$("${PSQL[@]}" -c "select public.begin_payment_checkout_attempt('$ORDER'::jsonb,$AMOUNT,'$KEY_ONE');")
python3 - "$PAID_RETRY" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['action']=='paid'
PY

# A changed delivery payload cannot reuse the same idempotency key.
CHANGED=$(printf '%s' "$ORDER" | sed 's/Test Street/Other Street/')
if "${PSQL[@]}" -c "select public.begin_payment_checkout_attempt('$CHANGED'::jsonb,$AMOUNT,'$KEY_ONE');" >/tmp/checkout-changed.out 2>&1; then
  echo "Changed checkout data unexpectedly reused the same key" >&2
  exit 1
fi

# A failed webhook is recorded once and the same reserved gateway order remains retryable.
FAIL_START=$("${PSQL[@]}" -c "select public.begin_payment_checkout_attempt('$ORDER'::jsonb,$AMOUNT,'$KEY_TWO');")
python3 - "$FAIL_START" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['action']=='create'
PY
FAIL_TOKEN=$("${PSQL[@]}" -c "select reservation_token from public.payment_checkout_keys where user_id='$USER_ID' and checkout_key='$KEY_TWO';")
"${PSQL[@]}" -c "select public.complete_payment_checkout_attempt('$USER_ID','$KEY_TWO','$FAIL_TOKEN','order_ci_failed_01');" >/dev/null
FAILED_EVENT='{"payload":{"payment":{"entity":{"id":"pay_ci_failed_01","order_id":"order_ci_failed_01","amount":0,"currency":"INR","error_code":"BAD_REQUEST_ERROR","error_description":"Test failure"}}}}'
FAILED=$("${PSQL[@]}" -c "select public.process_razorpay_webhook('evt_failed_01','payment.failed','$FAILED_EVENT'::jsonb);")
python3 - "$FAILED" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['duplicate'] is False
PY
FAIL_STATUS=$("${PSQL[@]}" -c "select status || ':' || last_attempt_status from payment_intents where gateway_order_id='order_ci_failed_01';")
test "$FAIL_STATUS" = "Reserved:Failed"
DUP_FAILED=$("${PSQL[@]}" -c "select public.process_razorpay_webhook('evt_failed_01','payment.failed','$FAILED_EVENT'::jsonb);")
python3 - "$DUP_FAILED" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['duplicate'] is True
PY
RETRY_FAILED=$("${PSQL[@]}" -c "select public.begin_payment_checkout_attempt('$ORDER'::jsonb,$AMOUNT,'$KEY_TWO');")
python3 - "$RETRY_FAILED" <<'PY'
import json,sys
v=json.loads(sys.argv[1])
assert v['action']=='reuse' and v['gateway_order_id']=='order_ci_failed_01',v
PY

# A stale Creating lease is recovered by restoring stock before a new attempt.
KEY_THREE="33333333-3333-4333-8333-333333333333"
STALE=$("${PSQL[@]}" -c "select public.begin_payment_checkout_attempt('$ORDER'::jsonb,$AMOUNT,'$KEY_THREE');")
python3 - "$STALE" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['action']=='create'
PY
"${PSQL[@]}" -c "update public.payment_checkout_keys set creation_started_at=now()-interval '3 minutes' where user_id='$USER_ID' and checkout_key='$KEY_THREE';"
RECOVERED=$("${PSQL[@]}" -c "select public.begin_payment_checkout_attempt('$ORDER'::jsonb,$AMOUNT,'$KEY_THREE');")
python3 - "$RECOVERED" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['action']=='create'
PY

echo "Stage 10.2 PostgreSQL integration checks passed."
