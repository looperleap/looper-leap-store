#!/usr/bin/env bash
set -euo pipefail
DIR="supabase/migrations"
EXPECTED=(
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
for file in "${EXPECTED[@]}"; do
  test -f "$DIR/$file" || { echo "Missing migration: $file" >&2; exit 1; }
done
ACTUAL="$(find "$DIR" -maxdepth 1 -type f -name '*.sql' -printf '%f\n' | LC_ALL=C sort)"
EXPECTED_TEXT="$(printf '%s\n' "${EXPECTED[@]}")"
if [ "$ACTUAL" != "$EXPECTED_TEXT" ]; then
  echo "Migration inventory/order differs from the reviewed manifest." >&2
  echo "Actual:" >&2
  printf '%s\n' "$ACTUAL" >&2
  exit 1
fi
# Explicitly guard critical function/table dependencies.
grep -q "create or replace function public.quote_coupon" "$DIR/20261217190000_stage12_coupons_marketing.sql"
grep -q "create table if not exists public.payment_intents" "$DIR/20261217194000_stage10_india_razorpay_payments.sql"
grep -q "create table if not exists public.payment_checkout_keys" "$DIR/20261217201000_stage10_1_razorpay_hardening.sql"
grep -q "alter table public.payment_checkout_keys" "$DIR/20261218220000_stage10_2_checkout_reservation_first.sql"
grep -q "create table if not exists public.coupon_payment_reservations" "$DIR/20261218240000_stage12_online_coupon_reservations.sql"
grep -q "payment_intent_coupon_reservation" "$DIR/20261218240000_stage12_online_coupon_reservations.sql"
grep -q "create or replace function public.process_razorpay_webhook" "$DIR/20261217201000_stage10_1_razorpay_hardening.sql"
grep -q "update_product_image_gallery" "$DIR/20261218250000_stage01_product_gallery_cas.sql"
grep -q "get_storefront_product_availability" "$DIR/20261221100000_storefront_product_availability.sql"
grep -q "pg_trgm" "$DIR/20261221110000_product_search_trigram_indexes.sql"
grep -q "products_name_trgm_idx" "$DIR/20261221110000_product_search_trigram_indexes.sql"
grep -q "add column if not exists color text" "$DIR/20261221130000_merchant_apparel_attributes.sql"
grep -q "products_merchant_gender_check" "$DIR/20261221130000_merchant_apparel_attributes.sql"
grep -q "google_product_category" "$DIR/20261221131000_storefront_merchant_apparel_projection.sql"
echo "Migration manifest and critical dependency-order checks passed."
echo "Note: this is an inventory/dependency-order check, not a full-chain apply test."
