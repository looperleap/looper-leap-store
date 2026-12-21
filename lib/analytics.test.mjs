import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnalyticsPayload, trackEcommerceEvent, trackPurchaseOnce } from './analytics.mjs';

test('analytics events are disabled outside an opted-in browser session', () => {
  assert.equal(trackEcommerceEvent('view_item', { currency: 'INR' }), false);
  assert.equal(trackPurchaseOnce('synthetic-order-1', { currency: 'INR' }), false);
});

test('only approved ecommerce event names are accepted', () => {
  assert.equal(buildAnalyticsPayload('user_login', {}), null);
  assert.equal(buildAnalyticsPayload('page_view', {}), null);
});

test('analytics payloads force INR and exclude customer personal information', () => {
  const payload = buildAnalyticsPayload('purchase', {
    currency: 'USD',
    value: 199,
    transaction_id: 'synthetic-order-1',
    customer_name: 'Test Customer',
    email: 'customer@example.test',
    phone: '9999999999',
    address: 'Test address',
    items: [{
      item_id: 'synthetic-sku-1',
      item_name: 'Kids Cotton Tee',
      item_category: 'Boys',
      item_variant: '2-3Y',
      price: 199,
      quantity: 1,
      email: 'should-not-be-sent@example.test',
    }],
  });
  assert.equal(payload.currency, 'INR');
  assert.equal(payload.transaction_id, 'synthetic-order-1');
  assert.equal(payload.email, undefined);
  assert.equal(payload.phone, undefined);
  assert.equal(payload.customer_name, undefined);
  assert.equal(payload.address, undefined);
  assert.equal(payload.items[0].email, undefined);
  assert.equal(payload.items[0].item_brand, 'LOOPER LEAP');
  assert.equal(payload.items[0].item_variant, '2-3Y');
});
