import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INDIA_PUBLIC_PRODUCT_COLUMNS,
  isValidIndianMobile,
  isValidIndianPincode,
  toStorefrontProduct,
  getProductArchiveUpdate,
  parseReturnRequest,
  isValidOrderStatusTransition,
  isValidIndianTrackingNumber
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
