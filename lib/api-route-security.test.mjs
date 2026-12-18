import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const read = (path) => readFileSync(resolve(process.cwd(), path), 'utf8');

test('customer order, invoice, coupon, cancellation and returns APIs verify bearer sessions', () => {
  const protectedRoutes = [
    ['app/api/account/orders/route.js', 'auth.getUser(token)'],
    ['app/api/account/orders/[id]/invoice/route.js', 'auth.getUser(token)'],
    ['app/api/coupons/validate/route.js', 'auth.getUser(token)'],
    ['app/api/orders/cancel/route.js', 'auth.getUser(token)'],
    ['app/api/orders/route.js', 'auth.getUser(token)'],
    ['app/api/payments/create-order/route.js', 'auth.getUser(token)'],
    ['app/api/payments/verify/route.js', 'auth.getUser(token)'],
    ['app/api/returns/route.js', 'auth.getUser(token)']
  ];
  for (const [path, marker] of protectedRoutes) {
    const source = read(path);
    assert.match(source, /authorization\.startsWith\(['"]Bearer ['"]\)/, path + ': bearer token required');
    assert.ok(source.includes(marker), path + ': token must be verified with Supabase Auth');
  }
});

test('newsletter preferences require a verified authenticated email', () => {
  const source = read('app/api/newsletter/route.js');
  assert.match(source, /supabaseAdmin\.auth\.getUser\(token\)/);
  assert.match(source, /email_confirmed_at/);
  assert.match(source, /body\.consent !== true/);
});

test('Razorpay webhook verifies raw-body HMAC and requires provider event id', () => {
  const source = read('app/api/payments/webhook/route.js');
  assert.match(source, /request\.text\(\)/);
  assert.match(source, /verifyRazorpayHmac\(rawBody, signature, secret\)/);
  assert.match(source, /x-razorpay-event-id/);
  assert.match(source, /process_razorpay_webhook/);
});

test('public order tracking fails closed without trusted edge identity and DB rate limits', () => {
  const source = read('app/api/track-order/route.js');
  assert.match(source, /getOrderTrackingClientIp/);
  assert.match(source, /createOrderTrackingClientKey/);
  assert.match(source, /createOrderTrackingTargetKey/);
  assert.match(source, /consume_order_tracking_rate_limit/);
  assert.match(source, /if \(!clientIp \|\| !rateLimitSecret\)/);
});

test('admin return settlement maps duplicate refund references to a conflict response', () => {
  const source = read('app/api/admin/returns/route.js');
  assert.match(source, /error\?\.code === '23505'/);
  assert.match(source, /refund settlement reference has already been recorded/);
  assert.match(source, /status: 409/);
});

test('service-role Supabase client is marked server-only', () => {
  const source = read('lib/supabase.js');
  assert.match(source, /^import ['"]server-only['"];/);
  assert.match(source, /SUPABASE_SERVICE_ROLE_KEY/);
});
