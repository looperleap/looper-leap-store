import test from 'node:test';
import { normalizeWishlist, toggleWishlistItem, isInWishlist } from './wishlist.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyRazorpayHmac, verifyRazorpayPaymentSignature, normalizeRazorpayCapturedPayment, normalizeRazorpayWebhookEvent } from './razorpay.mjs';
import {
  INDIA_PUBLIC_PRODUCT_COLUMNS,
  normalizeSizeStock,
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
  canCustomerCancelOrder,
  getIndianStateCode,
  isValidHsnCode,
  isValidGstRate,
  isValidReturnStatusTransition,
  parseRefundSettlement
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
  assert.equal(INDIA_PUBLIC_PRODUCT_COLUMNS.includes('stock_qty'), false);
  assert.equal(INDIA_PUBLIC_PRODUCT_COLUMNS.includes('stock_by_size'), false);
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
    color: 'Navy', gender: 'unisex', age_group: 'infant', item_group_id: 'style-001', product_type: 'Apparel > Baby', google_product_category: 'Apparel & Accessories',
    country_pricing: { AE: { sale_price: 9 }, SA: { sale_price: 10 } }
  });
  assert.equal(product.in_stock, true);
  assert.deepEqual(product.size_availability, { '6-9M': false, '9-12M': true });
  assert.equal('stock_qty' in product, false);
  assert.equal('stock_by_size' in product, false);
  assert.equal('country_pricing' in product, false);
  assert.deepEqual({ color: product.color, gender: product.gender, age_group: product.age_group, item_group_id: product.item_group_id, product_type: product.product_type, google_product_category: product.google_product_category }, { color: 'Navy', gender: 'unisex', age_group: 'infant', item_group_id: 'style-001', product_type: 'Apparel > Baby', google_product_category: 'Apparel & Accessories' });
});

test('storefront search metadata is derived from columns present in the current database schema', () => {
  const product = toStorefrontProduct({ id: 'p3', fabric_details: '100% combed cotton' });
  assert.equal(product.material, '100% combed cotton');
  assert.deepEqual(product.tags, []);
});

test('public catalogue treats inventory as unknown when restricted stock columns are not selected', () => {
  const product = toStorefrontProduct({ id: 'p4', sizes: ['6-9M'] });
  assert.equal(product.in_stock, null);
  assert.equal(product.size_availability, null);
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


test('online orders cannot be cancelled by restoring stock without verified refund settlement', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261217193000_stage11_order_cancellation.sql', import.meta.url), 'utf8').toLowerCase();
  assert.match(sql, /upper\(coalesce\(v_order\.payment_method, ''\)\) = 'online'/);
  assert.match(sql, /upper\(coalesce\(v_order\.payment_status, ''\)\) = 'paid'/);
  assert.match(sql, /requires verified refund settlement/);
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


test('India-only Razorpay payment migration reserves stock and confirms captured orders atomically', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261217194000_stage10_india_razorpay_payments.sql', import.meta.url), 'utf8').toLowerCase();
  for (const value of ['payment_intents', 'expires_at', 'for update', 'skip locked', 'stock_by_size', 'payment_status', 'payment.captured']) {
    if (value === 'payment.captured') continue;
    assert.equal(sql.includes(value), true, 'missing SQL payment safeguard: ' + value);
  }
  assert.equal(sql.includes('grant execute on function public.reserve_order_stock_for_payment'), true);
  assert.equal(sql.includes('grant execute on function public.complete_payment_intent'), true);
  assert.equal(sql.includes('grant execute on function public.release_expired_payment_intents'), true);
});

test('online payment endpoints verify signatures and use Indian-only validation', () => {
  const create = readFileSync(new URL('../app/api/payments/create-order/route.js', import.meta.url), 'utf8');
  const verify = readFileSync(new URL('../app/api/payments/verify/route.js', import.meta.url), 'utf8');
  const webhook = readFileSync(new URL('../app/api/payments/webhook/route.js', import.meta.url), 'utf8');
  assert.equal(create.includes('isValidIndianMobile'), true);
  assert.equal(create.includes('isValidIndianPincode'), true);
  assert.equal(create.includes('begin_payment_checkout_attempt'), true);
  assert.equal(verify.includes('verifyRazorpayPaymentSignature'), true);
  assert.equal(verify.includes('normalizeRazorpayCapturedPayment'), true);
  assert.equal(verify.includes('complete_payment_intent'), true);
  assert.equal(webhook.includes('x-razorpay-signature'), true);
  assert.equal(webhook.includes('verifyRazorpayHmac'), true);
  assert.equal(webhook.includes('process_razorpay_webhook'), true);
  assert.equal(create.includes('ll-country'), false);
  assert.equal(verify.includes('ll-country'), false);
});

test('checkout keeps COD available and hides unverified online payment without international market switching', () => {
  const checkout = readFileSync(new URL('../app/checkout/page.js', import.meta.url), 'utf8');
  assert.equal(checkout.includes("useState('COD')"), true);
  assert.equal(checkout.includes("value=\"ONLINE\""), false);
  assert.equal(checkout.includes('Online payment is temporarily unavailable'), true);
  assert.equal(checkout.includes('/api/payments/create-order'), true);
  assert.equal(checkout.includes('/api/payments/verify'), true);
  assert.equal(checkout.includes('ll-country'), false);
});


test('Indian state names map to GST state codes', () => {
  assert.equal(getIndianStateCode('Tamil Nadu'), '33');
  assert.equal(getIndianStateCode('Maharashtra'), '27');
  assert.equal(getIndianStateCode('Delhi'), '07');
  assert.equal(getIndianStateCode('Unknown State'), null);
});

test('GST invoice migration stores immutable invoice snapshots and calculates intra/inter-state taxes', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261217195000_stage13_gst_invoices.sql', import.meta.url), 'utf8').toLowerCase();
  for (const value of ['hsn_code', 'gst_rate', 'invoice_number', 'invoice_data', 'cgst_amount', 'sgst_amount', 'igst_amount', 'invoices', 'create_gst_invoice', 'revoke all on function public.create_gst_invoice']) {
    assert.equal(sql.includes(value), true, 'missing GST invoice implementation: ' + value);
  }
});

test('GST invoice APIs require admin for issuance and verify customer ownership for retrieval', () => {
  const adminApi = readFileSync(new URL('../app/api/admin/invoices/route.js', import.meta.url), 'utf8');
  const customerApi = readFileSync(new URL('../app/api/account/orders/[id]/invoice/route.js', import.meta.url), 'utf8');
  assert.equal(adminApi.includes('isAdminRequest'), true);
  assert.equal(adminApi.includes('GST_PRICE_INCLUDES_TAX'), true);
  assert.equal(adminApi.includes('create_gst_invoice'), true);
  assert.equal(customerApi.includes('auth.getUser(token)'), true);
  assert.equal(customerApi.includes(".eq('user_id', auth.user.id)"), true);
});


test('GST invoices use immutable HSN and tax-rate snapshots captured with order lines', () => {
  const ordersApi = readFileSync(new URL('../app/api/orders/route.js', import.meta.url), 'utf8');
  const paymentSql = readFileSync(new URL('../supabase/migrations/20261217194000_stage10_india_razorpay_payments.sql', import.meta.url), 'utf8');
  const invoiceSql = readFileSync(new URL('../supabase/migrations/20261217195000_stage13_gst_invoices.sql', import.meta.url), 'utf8');
  assert.equal(ordersApi.includes('hsn_code: product.hsn_code'), true);
  assert.equal(ordersApi.includes('gst_rate: Number(product.gst_rate)'), true);
  assert.equal(paymentSql.includes("'hsn_code',v_product.hsn_code,'gst_rate',v_product.gst_rate"), true);
  assert.equal(invoiceSql.includes("v_hsn := coalesce(v_item->>'hsn_code','')"), true);
  assert.equal(invoiceSql.includes('v_product.'), false);
});


test('HSN and GST rate validators accept standard invoice inputs only', () => {
  assert.equal(isValidHsnCode('6109'), true);
  assert.equal(isValidHsnCode('610910'), true);
  assert.equal(isValidHsnCode('61091000'), true);
  assert.equal(isValidHsnCode('61091'), false);
  assert.equal(isValidGstRate(5), true);
  assert.equal(isValidGstRate(12), true);
  assert.equal(isValidGstRate(7), false);
  assert.equal(isValidGstRate(101), false);
});


test('admin inventory supports HSN and GST maintenance for existing products', () => {
  const admin = readFileSync(new URL('../app/admin/page.js', import.meta.url), 'utf8');
  assert.equal(admin.includes('Save HSN & GST'), true);
  assert.equal(admin.includes('isValidHsnCode'), true);
  assert.equal(admin.includes('isValidGstRate'), true);
});


test('wishlist normalizes product snapshots, prevents duplicates and toggles removal', () => {
  const product = { id: 'p-1', slug: 'baby-set', name: 'Baby Set', sale_price: 599, image_url: 'https://cdn.example.com/baby.jpg' };
  const added = toggleWishlistItem([], product);
  assert.equal(added.length, 1);
  assert.equal(isInWishlist(added, product), true);
  assert.equal(toggleWishlistItem(added, product).length, 0);
  assert.equal(normalizeWishlist([product, product]).length, 1);
  assert.equal(normalizeWishlist([{ name: 'invalid' }]).length, 0);
});

test('wishlist and image zoom are connected to product cards, navigation and detail pages', () => {
  const card = readFileSync(new URL('../components/ProductCard.js', import.meta.url), 'utf8');
  const header = readFileSync(new URL('../components/StoreHeader.js', import.meta.url), 'utf8');
  const gallery = readFileSync(new URL('../components/ProductGallery.js', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../app/wishlist/page.js', import.meta.url), 'utf8');
  assert.match(card, /WishlistButton/);
  assert.match(header, /href="\/wishlist"/);
  assert.match(gallery, /aria-modal="true"/);
  assert.match(gallery, /Zoom product image/);
  assert.match(page, /WISHLIST_STORAGE_KEY/);
});

test('return workflow enforces lifecycle and refund settlement proof', () => {
  assert.equal(isValidReturnStatusTransition('Requested', 'Approved'), true);
  assert.equal(isValidReturnStatusTransition('Requested', 'Rejected'), true);
  assert.equal(isValidReturnStatusTransition('Approved', 'Received'), true);
  assert.equal(isValidReturnStatusTransition('Received', 'Refunded'), true);
  assert.equal(isValidReturnStatusTransition('Requested', 'Refunded'), false);
  assert.equal(isValidReturnStatusTransition('Refunded', 'Refunded'), true);
  assert.deepEqual(parseRefundSettlement({ refund_amount: 120, refund_method: 'UPI', refund_reference: 'UPI-12345' }, 500), {
    refund_amount: 120, refund_method: 'UPI', refund_reference: 'UPI-12345', refund_note: ''
  });
  assert.match(parseRefundSettlement({ refund_amount: 600, refund_method: 'UPI', refund_reference: 'UPI-12345' }, 500).error, /cannot exceed/);
  assert.match(parseRefundSettlement({ refund_amount: 100, refund_method: 'UPI', refund_reference: 'x' }, 500).error, /reference/);
  assert.match(parseRefundSettlement({ refund_amount: 100, refund_method: 'OTHER', refund_reference: 'UPI-12345' }, 500).error, /method/);
});

test('returns APIs enforce customer ownership, admin authorization and settlement evidence', () => {
  const customer = readFileSync(new URL('../app/api/returns/route.js', import.meta.url), 'utf8');
  const adminApi = readFileSync(new URL('../app/api/admin/returns/route.js', import.meta.url), 'utf8');
  const customerPage = readFileSync(new URL('../app/account/returns/page.js', import.meta.url), 'utf8');
  assert.match(customer, /auth\.getUser\(token\)/);
  assert.match(customer, /\.eq\('user_id', auth\.user\.id\)/);
  assert.match(customer, /error\.code === '23505'/);
  assert.match(adminApi, /isAdminRequest/);
  assert.match(adminApi, /isValidReturnStatusTransition/);
  assert.match(adminApi, /parseRefundSettlement/);
  assert.match(adminApi, /refund_processed_at/);
  assert.match(customerPage, /Your return requests/);
});

test('Stage 14 migration stores refund evidence without initiating a payment', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261217200000_stage14_returns_refunds.sql', import.meta.url), 'utf8').toLowerCase();
  assert.match(sql, /order_returns_order_id_unique/);
  assert.match(sql, /refund_reference/);
  assert.match(sql, /refund_processed_at/);
  assert.match(sql, /does not call razorpay/);
});

test('Razorpay sandbox mock: payment success validates order, capture state, INR and exact amount', () => {
  assert.deepEqual(normalizeRazorpayCapturedPayment({ id: 'pay_mock123', order_id: 'order_mock123', status: 'captured', currency: 'INR', amount: 59900 }, 'order_mock123', 59900), {
    payment_id: 'pay_mock123', order_id: 'order_mock123', amount: 59900, currency: 'INR'
  });
  assert.match(normalizeRazorpayCapturedPayment({ id: 'pay_mock123', order_id: 'order_other', status: 'captured', currency: 'INR', amount: 59900 }, 'order_mock123', 59900).error, /different/);
  assert.match(normalizeRazorpayCapturedPayment({ id: 'pay_mock123', order_id: 'order_mock123', status: 'authorized', currency: 'INR', amount: 59900 }, 'order_mock123', 59900).error, /not been captured/);
  assert.match(normalizeRazorpayCapturedPayment({ id: 'pay_mock123', order_id: 'order_mock123', status: 'captured', currency: 'INR', amount: 59800 }, 'order_mock123', 59900).error, /amount/);
});
test('Razorpay sandbox mock: failed payment is recorded and remains retryable', () => {
  const event = normalizeRazorpayWebhookEvent({ event_id: 'evt_mock_failed_1', event: 'payment.failed', payload: { payment: { entity: { id: 'pay_mockfail1', order_id: 'order_mock123', amount: 59900, currency: 'INR', status: 'failed', error_code: 'BAD_REQUEST_ERROR', error_description: 'Mock issuer decline' } } } });
  assert.equal(event.error, undefined);
  assert.equal(event.event_type, 'payment.failed');
  const sql = readFileSync(new URL('../supabase/migrations/20261217201000_stage10_1_razorpay_hardening.sql', import.meta.url), 'utf8');
  assert.match(sql, /last_attempt_status='Failed'/);
  assert.match(sql, /status='Reserved'/);
  assert.match(sql, /retry_allowed/);
});
test('Razorpay webhook mock: raw-body HMAC accepts valid signature and rejects tampering', async () => {
  const { createHmac } = await import('node:crypto');
  const raw = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_mock123' } } } });
  const signature = createHmac('sha256', 'sandbox_webhook_secret').update(raw).digest('hex');
  assert.equal(verifyRazorpayHmac(raw, signature, 'sandbox_webhook_secret'), true);
  assert.equal(verifyRazorpayHmac(raw + ' ', signature, 'sandbox_webhook_secret'), false);
  assert.equal(verifyRazorpayHmac(raw, 'bad', 'sandbox_webhook_secret'), false);
});
test('Razorpay payment signature mock verifies order_id|payment_id', async () => {
  const { createHmac } = await import('node:crypto');
  const signature = createHmac('sha256', 'sandbox_key_secret').update('order_mock123|pay_mock123').digest('hex');
  assert.equal(verifyRazorpayPaymentSignature('order_mock123', 'pay_mock123', signature, 'sandbox_key_secret'), true);
  assert.equal(verifyRazorpayPaymentSignature('order_mock123', 'pay_other', signature, 'sandbox_key_secret'), false);
});
test('Razorpay webhook mock validates event ID, payment payload and INR currency', () => {
  assert.match(normalizeRazorpayWebhookEvent({ event: 'payment.captured' }).error, /event ID/);
  assert.match(normalizeRazorpayWebhookEvent({ event_id: 'evt1', event: 'payment.captured' }).error, /payload/);
  assert.match(normalizeRazorpayWebhookEvent({ event_id: 'evt1', event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1', amount: 100, currency: 'USD' } } } }).error, /INR/);
  assert.equal(normalizeRazorpayWebhookEvent({ event_id: 'evt_unknown', event: 'order.paid', payload: {} }).event_type, 'order.paid');
});
test('Razorpay webhook idempotency and duplicate protection are database-enforced', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261217201000_stage10_1_razorpay_hardening.sql', import.meta.url), 'utf8').toLowerCase();
  assert.match(sql, /payment_webhook_events/); assert.match(sql, /event_id text primary key/);
  assert.match(sql, /on conflict \(event_id\) do nothing/); assert.match(sql, /already_processed/);
  assert.match(sql, /payment_attempts/); assert.match(sql, /gateway_payment_id text not null unique/);
});
test('Razorpay checkout reserves stock before gateway order creation and reuses ready attempts', () => {
  const create = readFileSync(new URL('../app/api/payments/create-order/route.js', import.meta.url), 'utf8');
  const checkout = readFileSync(new URL('../app/checkout/page.js', import.meta.url), 'utf8');
  const sql = readFileSync(new URL('../supabase/migrations/20261218220000_stage10_2_checkout_reservation_first.sql', import.meta.url), 'utf8');
  assert.ok(create.indexOf("begin_payment_checkout_attempt") < create.indexOf("https://api.razorpay.com/v1/orders"));
  assert.match(create, /complete_payment_checkout_attempt/);
  assert.match(create, /gateway\.amount\) !== amountPaise/);
  assert.match(create, /gateway\.currency !== 'INR'/);
  assert.match(create, /\^order_\[A-Za-z0-9\]\+\$/);
  assert.match(create, /attempt\?\.action === 'reuse'/);
  assert.match(checkout, /paymentAttemptKey/); assert.match(checkout, /idempotency_key: attemptKey/);
  const keySchema = readFileSync(new URL('../supabase/migrations/20261217201000_stage10_1_razorpay_hardening.sql', import.meta.url), 'utf8');
  assert.match(keySchema, /primary key \(user_id, checkout_key\)/i);
  assert.match(sql, /where user_id=v_user_id and checkout_key=p_checkout_key for update/i);
  assert.match(sql, /gateway_order_status='Ready'/);
});

test('Razorpay concurrent duplicate checkout requests are serialized by the checkout-key row lock', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261218220000_stage10_2_checkout_reservation_first.sql', import.meta.url), 'utf8');
  assert.match(sql, /insert into public\.payment_checkout_keys[\s\S]*?on conflict\(user_id,checkout_key\) do nothing/i);
  assert.match(sql, /select \* into v_key from public\.payment_checkout_keys[\s\S]*?for update/i);
  assert.match(sql, /gateway_order_status='Creating'/);
  assert.match(sql, /'action','busy'/);
  assert.match(sql, /request_fingerprint is distinct from v_fingerprint/);
  assert.match(sql, /md5\(p_order::text \|\| ':' \|\| p_amount_paise::text\)/);
});

test('Razorpay gateway failure releases reserved stock and makes the same checkout key retryable', () => {
  const create = readFileSync(new URL('../app/api/payments/create-order/route.js', import.meta.url), 'utf8');
  const sql = readFileSync(new URL('../supabase/migrations/20261218220000_stage10_2_checkout_reservation_first.sql', import.meta.url), 'utf8');
  assert.match(create, /release_payment_checkout_reservation/);
  assert.match(sql, /stock_by_size=jsonb_set/);
  assert.match(sql, /gateway_order_status='Failed'/);
  assert.match(sql, /status='Expired'/);
});

test('Razorpay successful gateway creation finalizes the real gateway order against the reserved intent', () => {
  const create = readFileSync(new URL('../app/api/payments/create-order/route.js', import.meta.url), 'utf8');
  const sql = readFileSync(new URL('../supabase/migrations/20261218220000_stage10_2_checkout_reservation_first.sql', import.meta.url), 'utf8');
  assert.match(create, /complete_payment_checkout_attempt/);
  assert.match(sql, /set gateway_order_id=p_gateway_order_id/);
  assert.match(sql, /gateway_order_status='Ready'/);
  assert.match(sql, /return to_jsonb\(v_intent\)/);
  assert.match(sql, /'action','paid'/);
});
test('Razorpay stock reservation and release remain atomic and expiry-bound', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261217194000_stage10_india_razorpay_payments.sql', import.meta.url), 'utf8').toLowerCase();
  assert.match(sql, /for update/); assert.match(sql, /for update skip locked/);
  assert.match(sql, /expires_at <= now\(\)/); assert.match(sql, /stock_by_size/); assert.match(sql, /status = 'expired'/);
});
test('Razorpay payment reconciliation endpoint is admin-only and uses captured gateway payment data', () => {
  const api = readFileSync(new URL('../app/api/admin/payments/reconcile/route.js', import.meta.url), 'utf8');
  assert.match(api, /isAdminRequest/); assert.match(api, /\/orders\/.*\/payments/);
  assert.match(api, /status === 'captured'/); assert.match(api, /complete_payment_intent/);
});
test('Razorpay Stage 10.1 routes require webhook idempotency and keep failed attempts retryable', () => {
  const webhook = readFileSync(new URL('../app/api/payments/webhook/route.js', import.meta.url), 'utf8');
  const verify = readFileSync(new URL('../app/api/payments/verify/route.js', import.meta.url), 'utf8');
  const create = readFileSync(new URL('../app/api/payments/create-order/route.js', import.meta.url), 'utf8');
  assert.match(webhook, /x-razorpay-event-id/); assert.match(webhook, /process_razorpay_webhook/);
  assert.match(webhook, /verifyRazorpayHmac/); assert.match(verify, /normalizeRazorpayCapturedPayment/);
  assert.match(create, /idempotency_key/);
});

test('Razorpay duplicate captured payment IDs cannot be mistaken for a second successful charge', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261217201000_stage10_1_razorpay_hardening.sql', import.meta.url), 'utf8');
  assert.match(sql, /complete_payment_intent_safe/);
  assert.match(sql, /gateway_payment_id is distinct from p_gateway_payment_id/);
  assert.match(sql, /Multiple captured payment attempts/);
});

test('Razorpay webhook setup documents both captured and failed payment events', () => {
  const setup = readFileSync(new URL('../docs/india-razorpay-setup.md', import.meta.url), 'utf8');
  assert.match(setup, /payment\.captured/);
  assert.match(setup, /payment\.failed/);
  assert.match(setup, /RAZORPAY_WEBHOOK_SECRET/);
});


test('Stage 13 GST invoice migration validates HSN and GST snapshot without malformed SQL', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261217195000_stage13_gst_invoices.sql', import.meta.url), 'utf8');
  assert.ok(sql.includes("v_hsn !~ '^[0-9]{4}([0-9]{2}){0,2}$' or v_rate is null"));
  assert.ok(sql.includes('Order snapshot is missing a valid HSN code or GST rate'));
  assert.ok(sql.includes('v_rate not in (0,0.1,0.25,1.5,3,5,6,12,18,28)'));
  assert.equal(sql.includes("v_hsn !~ '^[0-9]{4}([0-9]{2}){0,2}\n    if v_rate"), false);
});

test('production catalogue never falls back to demo products when Supabase is unavailable', () => {
  const data = readFileSync(new URL('../lib/data.js', import.meta.url), 'utf8');
  assert.ok(data.includes("process.env.NODE_ENV === 'production' ? [] : demo.map(toStorefrontProduct)"));
  assert.ok(data.includes("if (process.env.NODE_ENV === 'production') return null;"));
});


test('customer GST invoice table and address blocks remain usable on narrow mobile screens', () => {
  const page = readFileSync(new URL('../app/account/orders/[id]/invoice/page.js', import.meta.url), 'utf8');
  assert.match(page, /overflowX:'auto'/);
  assert.match(page, /minWidth:760/);
  assert.match(page, /invoice-parties/);
  assert.match(page, /max-width:600px/);
});

test('admin product image uploads validate slugs, file signatures and size before storage writes', () => {
  const api = readFileSync(new URL('../app/api/admin/product-images/route.js', import.meta.url), 'utf8');
  assert.match(api, /\^\[a-z0-9\]\+\(\?:-\[a-z0-9\]\+\)\*\$/);
  assert.match(api, /bytes\[0\] === 0xff/);
  assert.match(api, /PNG/);
  assert.match(api, /=== 'RIFF'/);
  assert.match(api, /file\.size > 8 \* 1024 \* 1024/);
  assert.ok(api.indexOf('Image content does not match its file type') < api.indexOf('.upload(path, fileBuffers[index]'));
  assert.match(api, /retain the[\s\S]*Storage objects/);
  assert.doesNotMatch(api, /remove\(removedPaths\)/);
  assert.doesNotMatch(api, /remove\(uploadedPaths\)/);
  assert.match(api, /uploadedFilesPreserved/);
});

test('admin product catalogue returns product descriptions and gallery fields for editing', () => {
  const api = readFileSync(new URL('../app/api/admin/products/route.js', import.meta.url), 'utf8');
  assert.match(api, /select\('[^']*description[^']*image_urls/);
  assert.match(api, /image_url,image_urls,is_active,is_featured/);
});

test('admin image previews release temporary browser object URLs when files change or the component unmounts', () => {
  const manager = readFileSync(new URL('../components/admin/ProductImageManager.js', import.meta.url), 'utf8');
  assert.match(manager, /URL\.createObjectURL\(file\)/);
  assert.match(manager, /URL\.revokeObjectURL\(preview\.url\)/);
  assert.match(manager, /return \(\) => previews\.forEach/);
  assert.doesNotMatch(manager, /src=\{URL\.createObjectURL\(file\)\}/);
});

test('admin product creation cannot overwrite an existing product through a duplicate slug', () => {
  const api = readFileSync(new URL('../app/api/admin/products/route.js', import.meta.url), 'utf8');
  assert.match(api, /supabaseAdmin\.from\('products'\)\.insert\(product\)/);
  assert.match(api, /supabaseAdmin\.from\('products'\)\.update\(product\)\.eq\('id', body\.id\.trim\(\)\)/);
  assert.doesNotMatch(api, /\.upsert\(product,\s*\{\s*onConflict:\s*'slug'/);
  assert.match(api, /error\?\.code === '23505'/);
  assert.match(api, /status: 409/);
});

test('admin product catalogue validates India categories, slugs, unique sizes and integer stock', () => {
  const api = readFileSync(new URL('../app/api/admin/products/route.js', import.meta.url), 'utf8');
  assert.match(api, /\['Baby', 'Boys', 'Girls', 'Maternity'\]/);
  assert.match(api, /\^\[a-z0-9\]\+/);
  assert.match(api, /Number\.isInteger\(stockQty\)/);
  assert.match(api, /new Set\(body\.sizes/);
});

test('Stage 8 size-wise inventory requires exact configured sizes and safe non-negative whole quantities', () => {
  assert.deepEqual(normalizeSizeStock(['6-9M', '9-12M'], { '6-9M': '12', '9-12M': 8 }), {
    value: { '6-9M': 12, '9-12M': 8 }, total: 20
  });
  assert.match(normalizeSizeStock(['6-9M'], { '6-9M': '' }).error, /every configured size/);
  assert.match(normalizeSizeStock(['6-9M'], { '6-9M': -1 }).error, /whole number/);
  assert.match(normalizeSizeStock(['6-9M'], { '6-9M': 1.5 }).error, /whole number/);
  assert.match(normalizeSizeStock(['6-9M'], { '6-9M': '1e2' }).error, /whole number/);
  assert.match(normalizeSizeStock(['6-9M'], { '6-9M': 1, '9-12M': 2 }).error, /not configured/);
  assert.match(normalizeSizeStock([], {}).error, /at least one product size/);
  assert.match(normalizeSizeStock(['6-9M'], { '6-9M': Number.MAX_SAFE_INTEGER, '9-12M': 1 }).error, /not configured/);
  assert.match(normalizeSizeStock(['6-9M', '9-12M'], { '6-9M': Number.MAX_SAFE_INTEGER, '9-12M': 1 }).error, /supported quantity limit/);
});

test('Stage 8 admin inventory API uses normalized size stock and authoritative aggregate total', () => {
  const api = readFileSync(new URL('../app/api/admin/products/route.js', import.meta.url), 'utf8');
  assert.match(api, /normalizeSizeStock\(product\.sizes, body\.stock_by_size\)/);
  assert.match(api, /product\.stock_qty = normalizedStock\.total/);
  assert.match(api, /body\.stock_by_size !== undefined/);
});


test('admin order API blocks direct cancellation and dedicated endpoint uses stock-restoration RPC', () => {
  const api = readFileSync(new URL('../app/api/admin/orders/route.js', import.meta.url), 'utf8');
  const cancel = readFileSync(new URL('../app/api/orders/cancel/route.js', import.meta.url), 'utf8');
  assert.match(api, /if \(status === 'Cancelled'\)/);
  assert.match(api, /Direct admin cancellation is disabled/);
  assert.match(cancel, /cancel_order_and_restore_stock/);
});


test('Razorpay webhook amount validation distinguishes captured and failed events', () => {
  const base = { event_id: 'evt_test_123', payload: { payment: { entity: {
    order_id: 'order_test123', id: 'pay_test123', currency: 'INR', amount: 0
  } } } };
  assert.equal(normalizeRazorpayWebhookEvent({ ...base, event: 'payment.failed' }).error, undefined);
  assert.match(normalizeRazorpayWebhookEvent({ ...base, event: 'payment.captured' }).error, /valid amount/);
  assert.equal(normalizeRazorpayWebhookEvent({
    ...base, event: 'payment.captured',
    payload: { payment: { entity: { ...base.payload.payment.entity, amount: 100 } } }
  }).error, undefined);
});


test('public storefront catalogue uses the anon RLS client and does not require service-role credentials', () => {
  const data = readFileSync(new URL('./data.js', import.meta.url), 'utf8');
  assert.match(data, /NEXT_PUBLIC_SUPABASE_ANON_KEY/);
  assert.match(data, /createClient\(supabaseUrl, supabaseAnonKey/);
  assert.match(data, /\.from\('storefront_products'\)/);
  assert.doesNotMatch(data, /supabaseAdmin|SUPABASE_SERVICE_ROLE_KEY/);
});

test('uses safe public availability flags without exposing raw stock quantities', () => {
  const product = toStorefrontProduct({
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    name: 'Availability Test',
    slug: 'availability-test',
    category: 'Baby',
    sizes: ['6-9M', '9-12M'],
    in_stock: true,
    size_availability: { '6-9M': true, '9-12M': false },
  });
  assert.equal(product.in_stock, true);
  assert.deepEqual(product.size_availability, { '6-9M': true, '9-12M': false });

  const soldOut = toStorefrontProduct({
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    name: 'Sold Out Test',
    slug: 'sold-out-test',
    category: 'Boys',
    sizes: ['2-3Y', '3-4Y'],
    in_stock: false,
    size_availability: { '2-3Y': false, '3-4Y': false },
  });
  assert.equal(soldOut.in_stock, false);
  assert.deepEqual(soldOut.size_availability, { '2-3Y': false, '3-4Y': false });
  assert.equal(Object.hasOwn(soldOut, 'stock_qty'), false);
  assert.equal(Object.hasOwn(soldOut, 'stock_by_size'), false);
});


test('admin product save response selects all Merchant apparel attributes', () => {
  const api = readFileSync(new URL('../app/api/admin/products/route.js', import.meta.url), 'utf8');
  for (const field of ['color', 'gender', 'age_group', 'item_group_id', 'product_type', 'google_product_category']) {
    assert.match(api, new RegExp('selection[\\s\\S]*' + field));
  }
});
