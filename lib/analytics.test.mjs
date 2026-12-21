import test from 'node:test';
import assert from 'node:assert/strict';
import { trackEcommerceEvent, trackPurchaseOnce } from './analytics.mjs';

test('analytics events are disabled outside an opted-in browser session', () => {
  assert.equal(trackEcommerceEvent('view_item', { currency: 'INR' }), false);
  assert.equal(trackPurchaseOnce('synthetic-order-1', { currency: 'INR' }), false);
});

test('only approved ecommerce event names are accepted', () => {
  assert.equal(trackEcommerceEvent('user_login', {}), false);
  assert.equal(trackEcommerceEvent('page_view', {}), false);
});
