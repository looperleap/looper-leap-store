import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  verifyRazorpayHmac,
  verifyRazorpayPaymentSignature,
  normalizeRazorpayCapturedPayment,
  normalizeRazorpayWebhookEvent,
} from './razorpay.mjs';

const secret = 'isolated-test-secret';
const sign = value => createHmac('sha256', secret).update(value).digest('hex');

test('Razorpay webhook HMAC accepts exact raw body and rejects tampering', () => {
  const body = '{"event":"payment.captured"}';
  assert.equal(verifyRazorpayHmac(body, sign(body), secret), true);
  assert.equal(verifyRazorpayHmac(body + ' ', sign(body), secret), false);
  assert.equal(verifyRazorpayHmac(body, 'bad-signature', secret), false);
  assert.equal(verifyRazorpayHmac(body, sign(body), ''), false);
});

test('Razorpay payment signature binds payment to gateway order', () => {
  const order = 'order_test123', payment = 'pay_test123';
  assert.equal(verifyRazorpayPaymentSignature(order, payment, sign(order + '|' + payment), secret), true);
  assert.equal(verifyRazorpayPaymentSignature(order, 'pay_other', sign(order + '|' + payment), secret), false);
  assert.equal(verifyRazorpayPaymentSignature('', payment, sign('|' + payment), secret), false);
});

test('captured payment requires matching order, INR, amount and valid payment ID', () => {
  const valid = { id:'pay_test123', order_id:'order_test123', status:'captured', currency:'INR', amount:129900 };
  assert.deepEqual(normalizeRazorpayCapturedPayment(valid, 'order_test123', 129900), {
    payment_id:'pay_test123', order_id:'order_test123', amount:129900, currency:'INR'
  });
  for (const changed of [
    { ...valid, order_id:'order_other' },
    { ...valid, status:'authorized' },
    { ...valid, currency:'USD' },
    { ...valid, amount:129901 },
    { ...valid, amount:'129900' },
    { ...valid, id:'invalid' },
  ]) assert.ok(normalizeRazorpayCapturedPayment(changed, 'order_test123', 129900).error);
});

test('webhook normalizer rejects incomplete or non-INR payment events', () => {
  const base = { event_id:'evt_123', event:'payment.captured', payload:{ payment:{ entity:{
    id:'pay_123', order_id:'order_123', currency:'INR', amount:100
  }}}};
  assert.equal(normalizeRazorpayWebhookEvent(base).event_id, 'evt_123');
  assert.ok(normalizeRazorpayWebhookEvent({ ...base, event_id:'' }).error);
  assert.ok(normalizeRazorpayWebhookEvent({ ...base, event:'payment.captured', payload:{} }).error);
  assert.ok(normalizeRazorpayWebhookEvent({ ...base, payload:{ payment:{ entity:{ ...base.payload.payment.entity, currency:'USD' }}}}).error);
  assert.ok(normalizeRazorpayWebhookEvent({ ...base, payload:{ payment:{ entity:{ ...base.payload.payment.entity, amount:99 }}}}).error);
});

test('unknown non-payment webhook types remain normalizable without payment payload', () => {
  const event = normalizeRazorpayWebhookEvent({ event_id:'evt_2', event:'refund.processed' });
  assert.equal(event.event_type, 'refund.processed');
  assert.equal(event.payment, null);
});
