import test from 'node:test';
import assert from 'node:assert/strict';
import { isSupportedCodPaymentMethod } from './order-payment-method.mjs';

test('accepts only the exact COD payment method', () => {
  assert.equal(isSupportedCodPaymentMethod('COD'), true);
});

test('rejects online, missing, empty and malformed payment methods', () => {
  for (const value of ['ONLINE', 'RAZORPAY', 'cod', '', null, undefined, 0, {}, 'COD ']) {
    assert.equal(isSupportedCodPaymentMethod(value), false, String(value));
  }
});
