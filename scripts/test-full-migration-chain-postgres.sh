#!/usr/bin/env bash
set -euo pipefail

# This script creates and destroys its own uniquely named PostgreSQL database.
# It never accepts or uses a Supabase URL/project ref.
: "${PGHOST:=127.0.0.1}"
: "${PGPORT:=5432}"
: "${PGUSER:=postgres}"
: "${PGDATABASE:=postgres}"
export PGHOST PGPORT PGUSER PGDATABASE
export PGPASSWORD="${POSTGRES_PASSWORD:-${PGPASSWORD:-postgres}}"

DB_NAME="looper_migration_chain_${GITHUB_RUN_ID:-local}_${RANDOM}_${RANDOM}"
SECOND_DB_NAME="${DB_NAME}_second"
RESTORE_DB_NAME="${DB_NAME}_restore"
BACKUP_FILE="$(mktemp /tmp/looper-migration-backup.XXXXXX.dump)"
RESTORE_SQL="$(mktemp /tmp/looper-migration-restore.XXXXXX.sql)"
cleanup() {
  dropdb --if-exists --force "$RESTORE_DB_NAME" >/dev/null 2>&1 || true
  dropdb --if-exists --force "$SECOND_DB_NAME" >/dev/null 2>&1 || true
  dropdb --if-exists --force "$DB_NAME" >/dev/null 2>&1 || true
  rm -f "$BACKUP_FILE" "$RESTORE_SQL"
}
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
create or replace function auth.uid()
returns uuid language sql stable
as $$ select null::uuid $$;

create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
SQL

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
  "20261220190000_storefront_is_on_sale.sql"
  "20261221100000_storefront_product_availability.sql"
  "20261221110000_product_search_trigram_indexes.sql"
  "20261221130000_merchant_apparel_attributes.sql"
  "20261221131000_storefront_merchant_apparel_projection.sql"
)

apply_chain() {
  local database="$1"
  local pass="$2"
  echo "=== Applying full migration chain: $pass ==="
  for migration in "${MIGRATIONS[@]}"; do
    echo "APPLY chain=$pass file=$migration"
    psql -X -v ON_ERROR_STOP=1 -d "$database" -f "supabase/migrations/$migration"
  done
}

apply_chain "$DB_NAME" "fresh database A"

psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "insert into auth.users(id) values ('00000000-0000-4000-8000-000000000099');"

snapshot() {
  local database="$1"
  psql -X -At -v ON_ERROR_STOP=1 -d "$database" -c "
    select
      (select count(*) from pg_class where relnamespace='public'::regnamespace and relkind in ('r','p','i')),
      (select count(*) from pg_constraint c join pg_class t on t.oid=c.conrelid where t.relnamespace='public'::regnamespace),
      (select count(*) from pg_policies where schemaname='public'),
      (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'),
      (select count(*) from information_schema.columns where table_schema='public'),
      (select count(*) from auth.users);
  "
}
FIRST_SNAPSHOT="$(snapshot "$DB_NAME")"

# A migration history is applied once, in order, to a fresh database. Replaying
# every historical migration over the already-upgraded schema is not a valid
# repeatability test: an earlier CREATE OR REPLACE VIEW may legitimately expose
# fewer columns than a later projection migration. Instead, build a second
# isolated database from scratch and compare the resulting schema/fixture
# snapshot. This verifies clean-install repeatability without changing migration
# semantics or masking ordering/dependency failures.
createdb "$SECOND_DB_NAME"
psql -X -v ON_ERROR_STOP=1 -d "$SECOND_DB_NAME" <<'SQL'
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
create or replace function auth.uid()
returns uuid language sql stable
as $$ select null::uuid $$;
create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
SQL
apply_chain "$SECOND_DB_NAME" "fresh database B"
psql -X -v ON_ERROR_STOP=1 -d "$SECOND_DB_NAME" -c "insert into auth.users(id) values ('00000000-0000-4000-8000-000000000099');"
SECOND_SNAPSHOT="$(snapshot "$SECOND_DB_NAME")"
if [[ "$FIRST_SNAPSHOT" != "$SECOND_SNAPSHOT" ]]; then
  echo "Fresh migration-chain builds produced different schema/fixture snapshots." >&2
  echo "Database A: $FIRST_SNAPSHOT" >&2
  echo "Database B: $SECOND_SNAPSHOT" >&2
  exit 1
fi

# Verify a disposable PostgreSQL backup can restore the migrated schema and fixture data.
pg_dump --format=custom --no-owner --no-acl --file "$BACKUP_FILE" "$DB_NAME"
createdb "$RESTORE_DB_NAME"
pg_restore --no-owner --no-acl --file "$RESTORE_SQL" "$BACKUP_FILE"
# Drop the PG17+ session setting so this archive restores on the PostgreSQL 16 CI service.
sed -i '/^SET transaction_timeout = 0;$/d' "$RESTORE_SQL"
psql -X -v ON_ERROR_STOP=1 -d "$RESTORE_DB_NAME" -f "$RESTORE_SQL"
RESTORED_SNAPSHOT="$(snapshot "$RESTORE_DB_NAME")"
if [[ "$FIRST_SNAPSHOT" != "$RESTORED_SNAPSHOT" ]]; then
  echo "Backup/restore verification changed schema or fixture row counts." >&2
  echo "Source:   $FIRST_SNAPSHOT" >&2
  echo "Restored: $RESTORED_SNAPSHOT" >&2
  exit 1
fi

psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" <<'SQL'
do $assert$
declare
  required_table text;
begin
  foreach required_table in array array[
    'products','orders','order_returns','coupons','coupon_redemptions',
    'newsletter_subscribers','marketing_events','payment_intents',
    'payment_checkout_keys','payment_attempts','payment_webhook_events','invoices'
  ] loop
    if to_regclass('public.' || required_table) is null then
      raise exception 'Required table missing after migration chain: %', required_table;
    end if;
  end loop;

  if not exists (select 1 from pg_attribute where attrelid='public.products'::regclass and attname='stock_by_size' and not attisdropped) then
    raise exception 'products.stock_by_size missing';
  end if;
  if not exists (select 1 from pg_attribute where attrelid='public.payment_checkout_keys'::regclass and attname='reservation_token' and not attisdropped) then
    raise exception 'payment_checkout_keys.reservation_token missing';
  end if;
  if not exists (select 1 from pg_attribute where attrelid='public.order_returns'::regclass and attname='refund_reference' and not attisdropped) then
    raise exception 'order_returns.refund_reference missing';
  end if;

  if not exists (select 1 from pg_proc where oid='public.quote_coupon(text,uuid,text,numeric,jsonb)'::regprocedure) then
    raise exception 'quote_coupon function missing';
  end if;
  if not exists (select 1 from pg_proc where oid='public.online_coupon_reservation_ready()'::regprocedure)
     or not public.online_coupon_reservation_ready() then
    raise exception 'Online coupon reservation triggers are not enabled';
  end if;
  if not exists (select 1 from pg_proc where oid='public.begin_payment_checkout_attempt(jsonb,bigint,text)'::regprocedure) then
    raise exception 'begin_payment_checkout_attempt function missing';
  end if;
  if not exists (select 1 from pg_proc where oid='public.process_razorpay_webhook(text,text,jsonb)'::regprocedure) then
    raise exception 'process_razorpay_webhook function missing';
  end if;
  if not exists (select 1 from pg_proc where oid='public.update_product_image_gallery(uuid,text,text[],text[])'::regprocedure) then
    raise exception 'update_product_image_gallery function missing';
  end if;
  if not exists (select 1 from pg_class where oid='public.storefront_products'::regclass and relkind='v') then
    raise exception 'India-only public storefront projection view is missing';
  end if;
  if not exists (select 1 from pg_indexes where schemaname='public' and indexname='products_active_stock_qty_idx') then
    raise exception 'Active stock summary index is missing';
  end if;
  -- The two Merchant apparel migrations must follow the trigram migration and
  -- remain safe on the second full-chain pass.
  if not exists (select 1 from pg_attribute where attrelid='public.products'::regclass and attname='color' and not attisdropped)
     or not exists (select 1 from pg_attribute where attrelid='public.products'::regclass and attname='gender' and not attisdropped)
     or not exists (select 1 from pg_attribute where attrelid='public.products'::regclass and attname='age_group' and not attisdropped)
     or not exists (select 1 from pg_attribute where attrelid='public.products'::regclass and attname='item_group_id' and not attisdropped)
     or not exists (select 1 from pg_attribute where attrelid='public.products'::regclass and attname='product_type' and not attisdropped)
     or not exists (select 1 from pg_attribute where attrelid='public.products'::regclass and attname='google_product_category' and not attisdropped) then
    raise exception 'Merchant apparel product attributes are incomplete';
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.products'::regclass and conname='products_merchant_gender_check')
     or not exists (select 1 from pg_constraint where conrelid='public.products'::regclass and conname='products_merchant_age_group_check') then
    raise exception 'Merchant apparel validation constraints are missing';
  end if;
  if not exists (select 1 from pg_attribute where attrelid='public.storefront_products'::regclass and attname='google_product_category' and not attisdropped)
     or not exists (select 1 from pg_attribute where attrelid='public.storefront_products'::regclass and attname='color' and not attisdropped) then
    raise exception 'Merchant apparel storefront projection is incomplete';
  end if;

  if not exists (select 1 from pg_extension where extname='pg_trgm') then
    raise exception 'pg_trgm extension is missing';
  end if;
  if not exists (select 1 from pg_indexes where schemaname='public' and indexname='products_name_trgm_idx') then
    raise exception 'Product name search index is missing';
  end if;
  if not exists (select 1 from pg_indexes where schemaname='public' and indexname='products_description_trgm_idx') then
    raise exception 'Product description search index is missing';
  end if;
  if not exists (select 1 from pg_indexes where schemaname='public' and indexname='products_created_at_desc_idx') then
    raise exception 'Admin product ordering index is missing';
  end if;
  if not exists (select 1 from pg_indexes where schemaname='public' and indexname='products_category_created_at_idx') then
    raise exception 'Admin category ordering index is missing';
  end if;
  if not has_function_privilege('anon','public.get_storefront_product_availability(uuid[])','EXECUTE')
     or not has_function_privilege('authenticated','public.get_storefront_product_availability(uuid[])','EXECUTE')
     or not has_function_privilege('service_role','public.get_storefront_product_availability(uuid[])','EXECUTE') then
    raise exception 'Public availability RPC grants are not explicitly configured';
  end if;
  if exists (
    select 1 from aclexplode((select proacl from pg_proc where oid='public.get_storefront_product_availability(uuid[])'::regprocedure))
    where grantee = 0 and privilege_type = 'EXECUTE'
  ) then
    raise exception 'Public availability RPC is executable by PUBLIC';
  end if;
  if has_column_privilege('anon','public.products','stock_qty','SELECT')
     or has_column_privilege('anon','public.products','stock_by_size','SELECT')
     or has_column_privilege('authenticated','public.products','stock_qty','SELECT')
     or has_column_privilege('authenticated','public.products','stock_by_size','SELECT') then
    raise exception 'Browser roles received direct access to raw stock quantities';
  end if;
  if not exists (select 1 from pg_attribute where attrelid='public.storefront_products'::regclass and attname='is_on_sale' and not attisdropped) then
    raise exception 'Computed is_on_sale storefront column is missing';
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='storefront_products'
      and column_name in ('country_pricing','stock_qty','stock_by_size')
  ) then
    raise exception 'Public storefront projection exposes restricted market or inventory columns';
  end if;
  if not has_table_privilege('anon','public.storefront_products','SELECT')
     or not has_table_privilege('authenticated','public.storefront_products','SELECT') then
    raise exception 'Browser roles cannot read the India storefront projection';
  end if;
  if has_function_privilege('anon','public.update_product_image_gallery(uuid,text,text[],text[])','EXECUTE')
     or has_function_privilege('authenticated','public.update_product_image_gallery(uuid,text,text[],text[])','EXECUTE')
     or not has_function_privilege('service_role','public.update_product_image_gallery(uuid,text,text[],text[])','EXECUTE') then
    raise exception 'Product gallery RPC must be service_role-only';
  end if;

  if not (select relrowsecurity from pg_class where oid='public.products'::regclass) then
    raise exception 'RLS is not enabled on products';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.payment_intents'::regclass) then
    raise exception 'RLS is not enabled on payment_intents';
  end if;

  -- Every public application table must be RLS-protected. Browser roles may
  -- read only the explicitly granted active catalogue columns, never mutate.
  if exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity
  ) then
    raise exception 'An application table in public has RLS disabled';
  end if;
  if has_table_privilege('anon','public.products','INSERT')
     or has_table_privilege('authenticated','public.products','INSERT')
     or has_table_privilege('anon','public.products','UPDATE')
     or has_table_privilege('authenticated','public.products','UPDATE')
     or has_table_privilege('anon','public.products','DELETE')
     or has_table_privilege('authenticated','public.products','DELETE') then
    raise exception 'Browser role has product mutation privileges';
  end if;
  if has_column_privilege('anon','public.products','country_pricing','SELECT')
     or has_column_privilege('authenticated','public.products','country_pricing','SELECT') then
    raise exception 'Legacy country_pricing is exposed to browser roles';
  end if;
  if not has_column_privilege('anon','public.products','name','SELECT')
     or not has_column_privilege('authenticated','public.products','sale_price','SELECT') then
    raise exception 'Expected public catalogue columns are not readable';
  end if;

  -- Check the intended row predicates, not just the RLS enabled bit.
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='products'
      and policyname='Public can read active products' and cmd='SELECT'
      and roles::text[] @> array['anon'] and qual ilike '%is_active%'
  ) then
    raise exception 'Active-products public SELECT policy is missing or changed';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='orders'
      and policyname='Customers can read their own orders' and cmd='SELECT'
      and roles::text[] @> array['authenticated']
      and qual ilike '%auth.uid%' and qual ilike '%user_id%'
  ) then
    raise exception 'Customer order ownership SELECT policy is missing or changed';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='coupons'
      and policyname='Public can read active coupons' and cmd='SELECT'
      and roles::text[] @> array['anon'] and qual ilike '%active%'
  ) then
    raise exception 'Active coupon row policy is missing or changed';
  end if;
  if exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename in ('payment_intents','payment_checkout_keys','payment_attempts',
        'payment_webhook_events','invoices','coupon_redemptions','coupon_payment_reservations','newsletter_subscribers',
        'marketing_events','order_tracking_rate_limits','order_returns')
      and (roles::text[] && array['anon','authenticated'])
  ) then
    raise exception 'A privileged application table has a browser-role RLS policy';
  end if;

  -- Every public SECURITY DEFINER RPC must be explicitly non-callable by
  -- browser roles and executable by the trusted server role only.
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prosecdef
      and p.oid <> 'public.get_storefront_product_availability(uuid[])'::regprocedure
      and (has_function_privilege('anon',p.oid,'EXECUTE')
        or has_function_privilege('authenticated',p.oid,'EXECUTE')
        or not has_function_privilege('service_role',p.oid,'EXECUTE'))
  ) then
    raise exception 'A SECURITY DEFINER RPC has unsafe browser/service_role EXECUTE grants';
  end if;

  foreach required_table in array array['payment_intents','payment_checkout_keys','payment_attempts','payment_webhook_events','coupon_payment_reservations'] loop
    if not (select relrowsecurity from pg_class where oid=('public.' || required_table)::regclass) then
      raise exception 'RLS is not enabled on %', required_table;
    end if;
    if has_table_privilege('anon', 'public.' || required_table, 'SELECT')
       or has_table_privilege('authenticated', 'public.' || required_table, 'SELECT')
       or has_table_privilege('anon', 'public.' || required_table, 'INSERT')
       or has_table_privilege('authenticated', 'public.' || required_table, 'INSERT')
       or has_table_privilege('anon', 'public.' || required_table, 'UPDATE')
       or has_table_privilege('authenticated', 'public.' || required_table, 'UPDATE')
       or has_table_privilege('anon', 'public.' || required_table, 'DELETE')
       or has_table_privilege('authenticated', 'public.' || required_table, 'DELETE') then
      raise exception 'Client role has direct privileges on %', required_table;
    end if;
    if not has_table_privilege('service_role', 'public.' || required_table, 'SELECT') then
      raise exception 'service_role lacks expected access to %', required_table;
    end if;
  end loop;
  if not (select relrowsecurity from pg_class where oid='public.coupon_payment_reservations'::regclass) then
    raise exception 'RLS is not enabled on coupon_payment_reservations';
  end if;
  if has_table_privilege('anon','public.coupon_payment_reservations','SELECT')
     or has_table_privilege('authenticated','public.coupon_payment_reservations','SELECT')
     or has_table_privilege('anon','public.coupon_payment_reservations','INSERT')
     or has_table_privilege('authenticated','public.coupon_payment_reservations','INSERT') then
    raise exception 'Browser roles have direct access to coupon payment reservations';
  end if;

  if not exists (
    select 1 from storage.buckets
    where id='product-images' and public=true and file_size_limit=8388608
      and allowed_mime_types = array['image/jpeg','image/png','image/webp']
  ) then
    raise exception 'product-images bucket public-read, 8 MiB size limit or allowed MIME configuration is incorrect';
  end if;
end
$assert$;
SQL

# Race two COD checkouts for the final unit of one size. Row locking must
# prevent overselling and create exactly one order.
STOCK_PRODUCT="99999999-9999-4999-8999-999999999999"
STOCK_USER="00000000-0000-4000-8000-000000000099"
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "insert into public.products(id,name,slug,category,mrp,sale_price,stock_qty,sizes,stock_by_size)
values('$STOCK_PRODUCT','Race Test Set','race-test-set','Baby',100,100,1,array['M'],jsonb_build_object('M',1));"
ORDER_PAYLOAD="jsonb_build_object('user_id','$STOCK_USER','customer_name','CI Race Buyer','email','race@example.com','phone','9876543210','address','Test Street','city','Tiruppur','state','Tamil Nadu','pincode','641601','items',jsonb_build_array(jsonb_build_object('id','$STOCK_PRODUCT','size','M','quantity',1)),'total_amount',100)"
set +e
psql -X -q -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.place_order_with_stock($ORDER_PAYLOAD);" >/tmp/cod-stock-race-one.out 2>&1 &
STOCK_ONE_PID=$!
psql -X -q -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.place_order_with_stock($ORDER_PAYLOAD);" >/tmp/cod-stock-race-two.out 2>&1 &
STOCK_TWO_PID=$!
wait "$STOCK_ONE_PID"; STOCK_ONE_STATUS=$?
wait "$STOCK_TWO_PID"; STOCK_TWO_STATUS=$?
set -e
if [[ $(( (STOCK_ONE_STATUS == 0) + (STOCK_TWO_STATUS == 0) )) -ne 1 ]]; then
  echo "Concurrent COD checkouts must have exactly one successful order" >&2; exit 1
fi
test "$(psql -X -At -d "$DB_NAME" -c "select stock_qty from public.products where id='$STOCK_PRODUCT';")" = "0"
test "$(psql -X -At -d "$DB_NAME" -c "select stock_by_size->>'M' from public.products where id='$STOCK_PRODUCT';")" = "0"
test "$(psql -X -At -d "$DB_NAME" -c "select count(*) from public.orders where items @> jsonb_build_array(jsonb_build_object('id','$STOCK_PRODUCT'));")" = "1"

# Online coupon quota is reserved in the same transaction as payment stock.
ONLINE_PRODUCT="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab"
ONLINE_USER_ONE="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
ONLINE_USER_TWO="cccccccc-cccc-4ccc-8ccc-cccccccccccc"
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "insert into auth.users(id) values('$ONLINE_USER_TWO') on conflict do nothing;"
ONLINE_KEY_ONE="11111111-1111-4111-8111-111111111111"
ONLINE_KEY_TWO="22222222-2222-4222-8222-222222222222"
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "insert into public.products(id,name,slug,category,mrp,sale_price,stock_qty,sizes,stock_by_size,is_active)
values('$ONLINE_PRODUCT','Online Coupon Test','online-coupon-test','Baby',100,100,10,array['M'],jsonb_build_object('M',10),true);
insert into public.coupons(code,discount_type,discount_value,min_order,active,total_usage_limit,per_customer_limit,usage_count)
values('ONLINEONE','percent',10,50,true,1,1,0);"
ONLINE_ORDER_ONE="{\"user_id\":\"$ONLINE_USER_ONE\",\"customer_name\":\"CI Online One\",\"email\":\"online-one@example.com\",\"phone\":\"9876543210\",\"address\":\"Test Street\",\"city\":\"Tiruppur\",\"state\":\"Tamil Nadu\",\"pincode\":\"641601\",\"coupon_code\":\"ONLINEONE\",\"items\":[{\"id\":\"$ONLINE_PRODUCT\",\"size\":\"M\",\"quantity\":1}]}"
ONLINE_ORDER_TWO="{\"user_id\":\"$ONLINE_USER_TWO\",\"customer_name\":\"CI Online Two\",\"email\":\"online-two@example.com\",\"phone\":\"9876543211\",\"address\":\"Test Street\",\"city\":\"Tiruppur\",\"state\":\"Tamil Nadu\",\"pincode\":\"641601\",\"coupon_code\":\"ONLINEONE\",\"items\":[{\"id\":\"$ONLINE_PRODUCT\",\"size\":\"M\",\"quantity\":1}]}"
ONLINE_START=$(psql -X -At -d "$DB_NAME" -c "select public.begin_payment_checkout_attempt('$ONLINE_ORDER_ONE'::jsonb,9000,'$ONLINE_KEY_ONE');")
python3 - "$ONLINE_START" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['action']=='create'
PY
ONLINE_TOKEN=$(psql -X -At -d "$DB_NAME" -c "select reservation_token from public.payment_checkout_keys where user_id='$ONLINE_USER_ONE' and checkout_key='$ONLINE_KEY_ONE';")
test "$(psql -X -At -d "$DB_NAME" -c "select count(*) from public.coupon_payment_reservations where status='Reserved';")" = "1"
# Coupon terms cannot be edited while a payment is holding the quota.
if psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "update public.coupons set active=false where code='ONLINEONE';" >/tmp/coupon-edit-pending.out 2>&1; then
  echo "Coupon terms unexpectedly changed during a pending online reservation" >&2; exit 1
fi
test "$(psql -X -At -d "$DB_NAME" -c "select active from public.coupons where code='ONLINEONE';")" = "t"
# Another customer cannot claim the final coupon slot while the first payment is pending.
if psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.begin_payment_checkout_attempt('$ONLINE_ORDER_TWO'::jsonb,9000,'$ONLINE_KEY_TWO');" >/tmp/online-coupon-quota-race.out 2>&1; then
  echo "Second online checkout unexpectedly reserved the last coupon use" >&2; exit 1
fi
test "$(psql -X -At -d "$DB_NAME" -c "select stock_qty from public.products where id='$ONLINE_PRODUCT';")" = "9"
# A COD order must not consume a coupon slot already held by an online checkout.
if psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.place_order_with_stock_and_coupon('$ONLINE_ORDER_TWO'::jsonb,'ONLINEONE');" >/tmp/cod-online-coupon-race.out 2>&1; then
  echo "COD order unexpectedly consumed an online-reserved coupon slot" >&2; exit 1
fi
test "$(psql -X -At -d "$DB_NAME" -c "select usage_count from public.coupons where code='ONLINEONE';")" = "0"
# Releasing a failed gateway creation frees the quota and restores stock.
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.release_payment_checkout_reservation('$ONLINE_USER_ONE','$ONLINE_KEY_ONE','$ONLINE_TOKEN');" >/dev/null
test "$(psql -X -At -d "$DB_NAME" -c "select r.status from public.coupon_payment_reservations r join public.payment_intents p on p.id=r.payment_intent_id where p.user_id='$ONLINE_USER_ONE';")" = "Released"
test "$(psql -X -At -d "$DB_NAME" -c "select stock_qty from public.products where id='$ONLINE_PRODUCT';")" = "10"
# A fresh online checkout can reserve the released coupon, capture it once and redeem it.
ONLINE_RETRY=$(psql -X -At -d "$DB_NAME" -c "select public.begin_payment_checkout_attempt('$ONLINE_ORDER_TWO'::jsonb,9000,'$ONLINE_KEY_TWO');")
python3 - "$ONLINE_RETRY" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['action']=='create'
PY
ONLINE_TOKEN_TWO=$(psql -X -At -d "$DB_NAME" -c "select reservation_token from public.payment_checkout_keys where user_id='$ONLINE_USER_TWO' and checkout_key='$ONLINE_KEY_TWO';")
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.complete_payment_checkout_attempt('$ONLINE_USER_TWO','$ONLINE_KEY_TWO','$ONLINE_TOKEN_TWO','order_online_coupon_ci_01');" >/dev/null
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.complete_payment_intent_safe('order_online_coupon_ci_01','pay_online_coupon_ci_01',9000);" >/dev/null
test "$(psql -X -At -d "$DB_NAME" -c "select usage_count from public.coupons where code='ONLINEONE';")" = "1"
test "$(psql -X -At -d "$DB_NAME" -c "select count(*) from public.coupon_redemptions r join public.coupons c on c.id=r.coupon_id where c.code='ONLINEONE';")" = "1"
test "$(psql -X -At -d "$DB_NAME" -c "select r.status from public.coupon_payment_reservations r join public.payment_intents p on p.id=r.payment_intent_id where p.gateway_order_id='order_online_coupon_ci_01';")" = "Redeemed"
if psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.begin_payment_checkout_attempt('$ONLINE_ORDER_ONE'::jsonb,9000,'33333333-3333-4333-8333-333333333333');" >/tmp/online-coupon-used.out 2>&1; then
  echo "Previously redeemed online coupon unexpectedly reused" >&2; exit 1
fi

# Per-customer quota must also include pending online reservations.
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "insert into public.coupons(code,discount_type,discount_value,min_order,active,total_usage_limit,per_customer_limit,usage_count)
values('ONLINEX','percent',10,50,true,null,1,0);"
USER_LIMIT_ORDER="{\"user_id\":\"$ONLINE_USER_ONE\",\"customer_name\":\"CI Online User Limit\",\"email\":\"online-one@example.com\",\"phone\":\"9876543210\",\"address\":\"Test Street\",\"city\":\"Tiruppur\",\"state\":\"Tamil Nadu\",\"pincode\":\"641601\",\"coupon_code\":\"ONLINEX\",\"items\":[{\"id\":\"$ONLINE_PRODUCT\",\"size\":\"M\",\"quantity\":1}]}"
USER_LIMIT_KEY_ONE="44444444-4444-4444-8444-444444444444"
USER_LIMIT_KEY_TWO="55555555-5555-4555-8555-555555555555"
USER_LIMIT_START=$(psql -X -At -d "$DB_NAME" -c "select public.begin_payment_checkout_attempt('$USER_LIMIT_ORDER'::jsonb,9000,'$USER_LIMIT_KEY_ONE');")
python3 - "$USER_LIMIT_START" <<'PY'
import json,sys
assert json.loads(sys.argv[1])['action']=='create'
PY
USER_LIMIT_TOKEN=$(psql -X -At -d "$DB_NAME" -c "select reservation_token from public.payment_checkout_keys where user_id='$ONLINE_USER_ONE' and checkout_key='$USER_LIMIT_KEY_ONE';")
if psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.begin_payment_checkout_attempt('$USER_LIMIT_ORDER'::jsonb,9000,'$USER_LIMIT_KEY_TWO');" >/tmp/online-coupon-customer-limit.out 2>&1; then
  echo "Same customer unexpectedly reserved the same single-use coupon twice" >&2; exit 1
fi
test "$(psql -X -At -d "$DB_NAME" -c "select count(*) from public.coupon_payment_reservations r join public.payment_intents p on p.id=r.payment_intent_id where p.user_id='$ONLINE_USER_ONE' and r.coupon_id=(select id from public.coupons where code='ONLINEX') and r.status='Reserved';")" = "1"
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.release_payment_checkout_reservation('$ONLINE_USER_ONE','$USER_LIMIT_KEY_ONE','$USER_LIMIT_TOKEN');" >/dev/null

echo "PASS: all ${#MIGRATIONS[@]} migrations applied in order to two independent disposable databases"
echo "PASS: fresh-install schema/fixture snapshots match: $FIRST_SNAPSHOT"
echo "PASS: disposable pg_dump / pg_restore round-trip preserved schema and fixture rows"
# Product gallery compare-and-swap prevents concurrent Admin edits from overwriting each other.
GALLERY_PRODUCT="eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee"
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "insert into public.products(id,name,slug,category,mrp,sale_price,stock_qty,sizes,image_url,image_urls)
values('$GALLERY_PRODUCT','Gallery CAS Test','gallery-cas-test','Baby',100,100,1,array['M'],null,'{}');"
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.update_product_image_gallery('$GALLERY_PRODUCT',null,'{}',array['https://images.example/one.jpg']);" >/dev/null
if psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.update_product_image_gallery('$GALLERY_PRODUCT',null,'{}',array['https://images.example/stale.jpg']);" >/tmp/gallery-stale-write.out 2>&1; then
  echo "Stale product gallery write unexpectedly overwrote a concurrent edit" >&2; exit 1
fi
test "$(psql -X -At -d "$DB_NAME" -c "select image_url from public.products where id='$GALLERY_PRODUCT';")" = "https://images.example/one.jpg"
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select public.update_product_image_gallery('$GALLERY_PRODUCT','https://images.example/one.jpg',array['https://images.example/one.jpg'],array['https://images.example/one.jpg','https://images.example/two.jpg']);" >/dev/null
test "$(psql -X -At -d "$DB_NAME" -c "select cardinality(image_urls) from public.products where id='$GALLERY_PRODUCT';")" = "2"

echo "PASS: required tables, columns, RPCs, RLS and product-images bucket verified"

# Public availability returns only booleans, never raw inventory quantities.
AVAILABILITY_PRODUCT="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"
AVAILABILITY_ZERO_PRODUCT="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2"
AVAILABILITY_INACTIVE_PRODUCT="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3"
psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" <<SQL
insert into public.products(id,name,slug,category,mrp,sale_price,stock_qty,sizes,stock_by_size,is_active)
values
('$AVAILABILITY_PRODUCT','Availability Test','availability-test','Baby',100,100,5,array['6-9M','9-12M'],'{"6-9M":3,"9-12M":0}'::jsonb,true),
('$AVAILABILITY_ZERO_PRODUCT','Zero Stock Test','zero-stock-test','Boys',100,100,0,array['2-3Y','3-4Y'],'{"2-3Y":0,"3-4Y":0}'::jsonb,true),
('$AVAILABILITY_INACTIVE_PRODUCT','Inactive Test','inactive-test','Girls',100,100,5,array['2-3Y'],'{"2-3Y":5}'::jsonb,false);
SQL
AVAILABILITY_RESULT="$(psql -X -At -d "$DB_NAME" -c "select row_to_json(a)::text from public.get_storefront_product_availability(array['$AVAILABILITY_PRODUCT'::uuid]) a;")"
AVAILABILITY_ZERO_RESULT="$(psql -X -At -d "$DB_NAME" -c "select row_to_json(a)::text from public.get_storefront_product_availability(array['$AVAILABILITY_ZERO_PRODUCT'::uuid]) a;")"
python3 - "$AVAILABILITY_RESULT" "$AVAILABILITY_ZERO_RESULT" <<'PY'
import json,sys
available=json.loads(sys.argv[1])
zero=json.loads(sys.argv[2])
assert available['in_stock'] is True
assert available['size_availability']=={'6-9M':True,'9-12M':False}
assert 'stock_qty' not in available and 'stock_by_size' not in available
assert zero['in_stock'] is False
assert zero['size_availability']=={'2-3Y':False,'3-4Y':False}
PY
if [[ -n "$(psql -X -At -d "$DB_NAME" -c "select 1 from public.get_storefront_product_availability(array['$AVAILABILITY_INACTIVE_PRODUCT'::uuid])")" ]]; then
  echo "Inactive product availability was exposed" >&2; exit 1
fi
if psql -X -v ON_ERROR_STOP=1 -d "$DB_NAME" -c "select * from public.get_storefront_product_availability(array(select gen_random_uuid() from generate_series(1,49)));" >/tmp/availability-too-many.out 2>&1; then
  echo "Availability RPC unexpectedly accepted more than 48 IDs" >&2; exit 1
fi
echo "PASS: public product availability exposes only stock booleans and size availability"
