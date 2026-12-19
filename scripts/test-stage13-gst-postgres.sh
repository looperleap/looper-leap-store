#!/usr/bin/env bash
set -euo pipefail
export PGPASSWORD="${POSTGRES_PASSWORD:-postgres}"
PGHOST="${PGHOST:-127.0.0.1}" PGPORT="${PGPORT:-5432}" PGUSER="${PGUSER:-postgres}"
export PGHOST PGPORT PGUSER
createdb gst_invoice_test
export PGDATABASE=gst_invoice_test
PSQL=(psql -X -q -v ON_ERROR_STOP=1 -A -t)
"${PSQL[@]}" -f scripts/stage13-gst-postgres-setup.sql
"${PSQL[@]}" -f supabase/migrations/20261217195000_stage13_gst_invoices.sql

"${PSQL[@]}" -c "insert into public.orders(id,status,items,total_amount,payment_method,payment_status,customer_name,email,phone,address,city,state,pincode) values
('11111111-1111-4111-8111-111111111111','Shipped','[{\"id\":\"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa\",\"name\":\"Baby Set\",\"quantity\":1,\"sale_price\":105,\"hsn_code\":\"6109\",\"gst_rate\":5,\"size\":\"M\"}]'::jsonb,105,'COD','Pending','CI Buyer','buyer@example.com','9876543210','Test Street','Tiruppur','Tamil Nadu','641601'),
('22222222-2222-4222-8222-222222222222','Delivered','[{\"id\":\"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa\",\"name\":\"Baby Set\",\"quantity\":1,\"sale_price\":105,\"hsn_code\":\"6109\",\"gst_rate\":5,\"size\":\"M\"}]'::jsonb,105,'COD','Pending','CI Buyer','buyer@example.com','9876543210','Test Street','Mumbai','Maharashtra','400001'),
('33333333-3333-4333-8333-333333333333','Shipped','[{\"id\":\"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa\",\"name\":\"Baby Set\",\"quantity\":1,\"sale_price\":105,\"size\":\"M\"}]'::jsonb,105,'COD','Pending','CI Buyer','buyer@example.com','9876543210','Test Street','Tiruppur','Tamil Nadu','641601');"

SELLER_GSTIN="33ABCDE1234F1Z5"
INTRA=$("${PSQL[@]}" -c "select public.create_gst_invoice('11111111-1111-4111-8111-111111111111','$SELLER_GSTIN','LOOPER TEX','Tiruppur, Tamil Nadu','33','641601','33');")
python3 - "$INTRA" <<'PY'
import json,sys
v=json.loads(sys.argv[1]); d=v['invoice_data']
assert d['supply_type']=='Intra-state',d
assert float(d['taxable_amount'])==100.0,d
assert float(d['cgst'])==2.5 and float(d['sgst'])==2.5 and float(d['igst'])==0.0,d
assert float(d['invoice_total'])==105.0,d
PY
INTRA_AGAIN=$("${PSQL[@]}" -c "select public.create_gst_invoice('11111111-1111-4111-8111-111111111111','$SELLER_GSTIN','LOOPER TEX','Tiruppur, Tamil Nadu','33','641601','33');")
python3 - "$INTRA" "$INTRA_AGAIN" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['invoice_number']==json.loads(sys.argv[2])['invoice_number']
PY

INTER=$("${PSQL[@]}" -c "select public.create_gst_invoice('22222222-2222-4222-8222-222222222222','$SELLER_GSTIN','LOOPER TEX','Tiruppur, Tamil Nadu','33','641601','27');")
python3 - "$INTER" <<'PY'
import json,sys
d=json.loads(sys.argv[1])['invoice_data']
assert d['supply_type']=='Inter-state',d
assert float(d['cgst'])==0 and float(d['sgst'])==0 and float(d['igst'])==5.0,d
PY

if "${PSQL[@]}" -c "select public.create_gst_invoice('33333333-3333-4333-8333-333333333333','$SELLER_GSTIN','LOOPER TEX','Tiruppur, Tamil Nadu','33','641601','33');" >/tmp/gst-missing-hsn.out 2>&1; then
  echo "Invoice unexpectedly issued without HSN/GST snapshot" >&2
  exit 1
fi

echo "Stage 13 GST PostgreSQL integration checks passed."
