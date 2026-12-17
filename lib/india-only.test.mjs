import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  INDIA_PUBLIC_PRODUCT_COLUMNS,
  isValidIndianMobile,
  isValidIndianPincode,
  toStorefrontProduct,
  getProductArchiveUpdate,
  parseReturnRequest,
  isValidOrderStatusTransition,
  isValidIndianTrackingNumber,
  normalizeCouponCode,
  validateCouponDefinition,
  calculateCouponDiscount,
  formatINR,
  canCustomerCancelOrder
} from './india-only.mjs';

test('accepts Indian six-digit PIN codes and rejects invalid values', () => {
  assert.equal(isValidIndianPincode('641604'), true);
  assert.equal(isValidIndianPincode('110001'), true);
  assert.equal(isValidIndianPincode('000000'), false);
  assert.equal(isValidIndianPincode('64160'), false);
  assert.equal(isValidIndianPincode('64160A'), false);
});

test('accepts Indian mobile numbers beginning with 6-9 only', () => {
  assert.equal(isValidIndianMobile('9876543210'), true);
  assert.equal(isValidIndianMobile('6123456789'), true);
  assert.equal(isValidIndianMobile('1234567890'), false);
  assert.equal(isValidIndianMobile('987654321'), false);
});

test('public product query does not select legacy market pricing', () => {
  assert.equal(INDIA_PUBLIC_PRODUCT_COLUMNS.includes('country_pricing'), false);
  assert.equal(INDIA_PUBLIC_PRODUCT_COLUMNS.includes('material'), false);
  assert.equal(INDIA_PUBLIC_PRODUCT_COLUMNS.includes('tags'), false);
});

test('storefront product exposes availability but not inventory or market internals', () => {
  const product = toStorefrontProduct({
    id: 'p1',
    name: 'Baby Set',
    slug: 'baby-set',
    mrp: 799,
    sale_price: 599,
    sizes: ['6-9M', '9-12M'],
    stock_qty: 12,
    stock_by_size: { '6-9M': 0, '9-12M': 4 },
    country_pricing: { AE: { sale_price: 9 }, SA: { sale_price: 10 } }
  });
  assert.equal(product.in_stock, true);
  assert.deepEqual(product.size_availability, { '6-9M': false, '9-12M': true });
  assert.equal('stock_qty' in product, false);
  assert.equal('stock_by_size' in product, false);
  assert.equal('country_pricing' in product, false);
});

test('aggregate stock remains supported when size-wise stock is not configured', () => {
  const product = toStorefrontProduct({ id: 'p2', stock_qty: 3, stock_by_size: null, sizes: [] });
  assert.equal(product.in_stock, true);
  assert.equal(product.size_availability, null);
});

test('product archive is reversible and never requests record or image deletion', () => {
  const update = getProductArchiveUpdate();
  assert.deepEqual(update, { is_active: false, is_featured: false });
  assert.equal('delete' in update, false);
  assert.equal('image_url' in update, false);
});

test('return requests require a UUID and a bounded reason', () => {
  assert.deepEqual(parseReturnRequest({ order_id: 'not-an-id', reason: 'The item is damaged.' }), { error: 'Enter a valid order ID.' });
  assert.deepEqual(parseReturnRequest({ order_id: '550e8400-e29b-41d4-a716-446655440000', reason: 'short' }), { error: 'Return reason must be between 10 and 1,000 characters.' });
  assert.deepEqual(parseReturnRequest({ order_id: '550e8400-e29b-41d4-a716-446655440000', reason: 'The item arrived damaged.' }), { orderId: '550e8400-e29b-41d4-a716-446655440000', reason: 'The item arrived damaged.' });
});

test('order status transitions follow the fulfilment lifecycle', () => {
  assert.equal(isValidOrderStatusTransition('Placed', 'Confirmed'), true);
  assert.equal(isValidOrderStatusTransition('Confirmed', 'Processing'), true);
  assert.equal(isValidOrderStatusTransition('Packed', 'Shipped'), true);
  assert.equal(isValidOrderStatusTransition('Shipped', 'Delivered'), true);
  assert.equal(isValidOrderStatusTransition('Placed', 'Delivered'), false);
  assert.equal(isValidOrderStatusTransition('Delivered', 'Cancelled'), false);
  assert.equal(isValidOrderStatusTransition('Cancelled', 'Processing'), false);
  assert.equal(isValidOrderStatusTransition('Shipped', 'Shipped'), true);
});

test('Indian carrier tracking reference is bounded and safe', () => {
  assert.equal(isValidIndianTrackingNumber('DTDC/123456789'), true);
  assert.equal(isValidIndianTrackingNumber('AB-12345'), true);
  assert.equal(isValidIndianTrackingNumber(''), false);
  assert.equal(isValidIndianTrackingNumber('AB 12345'), false);
  assert.equal(isValidIndianTrackingNumber('x'.repeat(65)), false);
});

test('coupon codes normalize and coupon rules validate dates, values and limits', () => {
  assert.equal(normalizeCouponCode('  baby 2026 '), 'BABY2026');
  assert.equal(validateCouponDefinition({ code: 'SAVE10', discount_type: 'percent', discount_value: 10 }).value.discount_value, 10);
  assert.equal(validateCouponDefinition({ code: 'SAVE10', discount_type: 'percentage', discount_value: 10 }).value.discount_type, 'percent');
  assert.equal(validateCouponDefinition({ code: 'SAVE10', discount_type: 'fixed', discount_value: 10 }).value.discount_type, 'flat');
  assert.equal(validateCouponDefinition({ code: 'X', discount_type: 'percent', discount_value: 10 }).error !== undefined, true);
  assert.equal(validateCouponDefinition({ code: 'SAVE', discount_type: 'percent', discount_value: 120 }).error !== undefined, true);
  assert.equal(validateCouponDefinition({ code: 'SAVE', discount_type: 'flat', discount_value: 100, starts_at: '2026-12-20', expires_at: '2026-12-19' }).error !== undefined, true);
  assert.equal(validateCouponDefinition({ code: 'SAVE', discount_type: 'flat', discount_value: 100, per_customer_limit: 0 }).error !== undefined, true);
});

test('coupon discounts respect eligible subtotal and maximum discount', () => {
  assert.equal(calculateCouponDiscount({ discount_type: 'percent', discount_value: 10, max_discount: 50, eligible_subtotal: 800 }), 50);
  assert.equal(calculateCouponDiscount({ discount_type: 'flat', discount_value: 200, max_discount: null, eligible_subtotal: 150 }), 150);
  assert.equal(calculateCouponDiscount({ discount_type: 'percent', discount_value: 10, eligible_subtotal: 0 }), 0);
});

test('coupon migration defines atomic, single-order redemption and service-role-only access', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261217190000_stage12_coupons_marketing.sql', import.meta.url), 'utf8').toLowerCase();
  assert.match(sql, /order_id uuid not null unique references public\.orders/);
  assert.match(sql, /where upper\(code\) = v_code and active = true for update/);
  assert.match(sql, /usage_count = usage_count \+ 1/);
  assert.match(sql, /per_customer_limit/);
  assert.match(sql, /discount_type = 'percent'/);
  assert.match(sql, /discount_type = 'flat'/);
  assert.match(sql, /total_usage_limit/);
  assert.match(sql, /starts_at/);
  assert.match(sql, /expires_at/);
  assert.match(sql, /revoke all on public\.coupons, public\.coupon_redemptions, public\.newsletter_subscribers, public\.marketing_events from anon, authenticated/);
  assert.match(sql, /grant execute on function public\.place_order_with_stock_and_coupon/);
  assert.match(sql, /alter table public\.newsletter_subscribers enable row level security/);
});


test('India-only price formatting always uses INR', () => {
  assert.equal(formatINR(599), '₹599');
  assert.equal(formatINR(599.5), '₹599.5');
  assert.equal(formatINR(-10), '₹0');
  assert.equal(formatINR('not-a-number'), '₹0');
});

test('customer storefront and admin expose the required India categories', () => {
  const homepage = readFileSync(new URL('../app/page.js', import.meta.url), 'utf8');
  const shop = readFileSync(new URL('../app/shop/page.js', import.meta.url), 'utf8');
  const admin = readFileSync(new URL('../app/admin/page.js', import.meta.url), 'utf8');
  for (const source of [homepage, shop, admin]) assert.match(source, /Maternity/);
  assert.match(homepage, /name: 'Maternity'/);
  assert.doesNotMatch(homepage, /name: 'Nightwear'/);
});

test('active checkout does not read the legacy international market cookie', () => {
  const checkout = readFileSync(new URL('../app/checkout/page.js', import.meta.url), 'utf8');
  const ordersApi = readFileSync(new URL('../app/api/orders/route.js', import.meta.url), 'utf8');
  assert.doesNotMatch(checkout, /ll-country|AED|SAR|country_pricing/);
  assert.doesNotMatch(ordersApi, /ll-country|AED|SAR|country_pricing/);
});


test('customer cancellation is available only before dispatch', () => {
  for (const status of ['Placed', 'Confirmed', 'Processing', 'Packed']) assert.equal(canCustomerCancelOrder(status), true);
  for (const status of ['Shipped', 'Delivered', 'Cancelled', 'Unknown']) assert.equal(canCustomerCancelOrder(status), false);
});

test('order cancellation migration restores stock and restricts execution to service role', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261217193000_stage11_order_cancellation.sql', import.meta.url), 'utf8').toLowerCase();
  assert.match(sql, /for update/);
  assert.match(sql, /stock_by_size/);
  assert.match(sql, /stock_qty = coalesce\(stock_qty, 0\) \+ v_qty/);
  assert.match(sql, /status not in \('placed', 'confirmed', 'processing', 'packed'\)/);
  assert.match(sql, /grant execute on function public\.cancel_order_and_restore_stock/);
});


test('customer order history API scopes results to the authenticated account', () => {
  const api = readFileSync(new URL('../app/api/account/orders/route.js', import.meta.url), 'utf8');
  assert.equal(api.includes('auth.getUser(token)'), true);
  assert.equal(api.includes(".eq('user_id', auth.user.id)"), true);
  assert.equal(api.includes('.limit(100)'), true);
});


test('checkout lets customers correct missing account name and mobile details', () => {
  const checkout = readFileSync(new URL('../app/checkout/page.js', import.meta.url), 'utf8');
  const nameField = checkout.slice(checkout.indexOf('name="name"'), checkout.indexOf('name="phone"'));
  const phoneField = checkout.slice(checkout.indexOf('name="phone"'), checkout.indexOf('name="email"'));
  assert.match(nameField, /onChange=\{update\}/);
  assert.match(phoneField, /onChange=\{update\}/);
  assert.doesNotMatch(nameField, /readOnly/);
  assert.doesNotMatch(phoneField, /readOnly/);
});
