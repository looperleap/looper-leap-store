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

test('online checkout no longer blocks coupons and sends server-quoted amount into atomic reservation', () => {
  const source = read('app/api/payments/create-order/route.js');
  assert.doesNotMatch(source, /Coupon codes are temporarily unavailable for online payment/);
  assert.match(source, /rpc\('online_coupon_reservation_ready'/);
  assert.match(source, /reservationReady !== true/);
  assert.match(source, /rpc\('quote_coupon'/);
  assert.match(source, /coupon_code: couponCode/);
  assert.match(source, /rpc\('begin_payment_checkout_attempt'/);
  assert.match(source, /p_amount_paise: amountPaise/);
});

test('online coupon reservations are transactional, expiring and protected from COD over-redemption', () => {
  const source = read('supabase/migrations/20261218240000_stage12_online_coupon_reservations.sql');
  assert.match(source, /after insert on public\.payment_intents/i);
  assert.match(source, /for update/i);
  assert.match(source, /total_usage_limit/i);
  assert.match(source, /per_customer_limit/i);
  assert.match(source, /after update of status on public\.payment_intents/i);
  assert.match(source, /before insert on public\.coupon_redemptions/i);
  assert.match(source, /status='Released'/);
  assert.match(source, /status='Redeemed'/);
  assert.match(source, /online_coupon_reservation_ready/);
  assert.match(source, /tgenabled in \('O','A'\)/);
  assert.match(source, /prevent_coupon_terms_change_with_pending_reservations/);
  assert.match(source, /coupon_terms_pending_reservation_guard/);
  assert.match(source, /Coupon terms cannot change while an online payment reservation is pending/);
});

test('local Storage backup script refuses remote targets and verifies SHA-256 restore', () => {
  const source = read('scripts/test-local-storage-backup-restore.sh');
  assert.match(source, /127\\.0\\.0\\.1\|localhost/);
  assert.match(source, /supabase storage cp .* -r --experimental/);
  assert.match(source, /CLI_MAJOR/);
  assert.match(source, /jq -e/);
  assert.match(source, /sha256sum/);
  assert.ok(source.includes('diff -u "$BACKUP/source.sha256" "$BACKUP/restored.sha256"'));
  assert.match(source, /anon-write/);
  assert.match(source, /bad-mime/);
  assert.doesNotMatch(source, /--remote|--linked|--local|project-ref/);
});

test('Supabase local stack config is isolated and pins the reviewed product-images bucket policy', () => {
  const source = read('supabase/config.toml');
  assert.match(source, /project_id = "looper-leap-local"/);
  assert.match(source, /major_version = 17/);
  assert.match(source, /file_size_limit = "8MiB"/);
  assert.match(source, /allowed_mime_types = \["image\/jpeg", "image\/png", "image\/webp"\]/);
  assert.doesNotMatch(source, /twzujqtfoikexapkpczn|service_role_key|RAZORPAY_KEY_SECRET/i);
});
