import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const port = Number(process.env.SECURITY_TEST_PORT || 3217);
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)], {
  stdio: 'ignore',
  env: {
    ...process.env,
    PORT: String(port),
    NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'ci-placeholder-anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'ci-placeholder-service-role-key',
    ADMIN_EMAILS: 'admin@example.com',
    RAZORPAY_KEY_ID: 'rzp_test_ci_placeholder',
    RAZORPAY_KEY_SECRET: 'ci-placeholder-razorpay-secret',
    RAZORPAY_WEBHOOK_SECRET: 'ci-placeholder-webhook-secret',
  },
});

async function request(path, options = {}) {
  return fetch(origin + path, { ...options, redirect: 'manual' });
}

async function waitUntilReady() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (server.exitCode !== null) throw new Error('Next.js server exited before runtime security tests.');
    try {
      const response = await request('/api/admin/products');
      if (response.status === 401) return;
    } catch {}
    await delay(500);
  }
  throw new Error('Next.js server did not become ready for runtime security tests.');
}

try {
  await waitUntilReady();

  const unauthorized = [
    ['GET', '/api/admin/products'],
    ['GET', '/api/admin/orders'],
    ['GET', '/api/admin/customers'],
    ['GET', '/api/admin/coupons'],
    ['GET', '/api/admin/invoices'],
    ['GET', '/api/admin/marketing'],
    ['GET', '/api/admin/returns'],
    ['PATCH', '/api/admin/returns'],
    ['POST', '/api/admin/product-images'],
    ['PUT', '/api/admin/product-images'],
    ['POST', '/api/admin/payments/reconcile'],
    ['POST', '/api/admin/coupons'],
    ['POST', '/api/admin/invoices'],
    ['POST', '/api/orders'],
    ['POST', '/api/orders/cancel'],
    ['POST', '/api/coupons/validate'],
    ['POST', '/api/payments/create-order'],
    ['POST', '/api/payments/verify'],
    ['POST', '/api/returns'],
    ['POST', '/api/newsletter'],
    ['GET', '/api/account/orders'],
    ['GET', '/api/returns'],
    ['DELETE', '/api/newsletter'],
    ['GET', '/api/account/orders/00000000-0000-4000-8000-000000000001/invoice'],
  ];

  for (const [method, path] of unauthorized) {
    const response = await request(path, { method });
    assert.equal(response.status, 401, `${method} ${path} must reject unauthenticated access`);
  }

  const retiredAdminRoute = await request('/api/admin/products/orders');
  assert.equal(retiredAdminRoute.status, 410, 'legacy shared-password admin route must remain retired');

  const invalidWebhook = await request('/api/payments/webhook', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{',
  });
  assert.equal(invalidWebhook.status, 400, 'webhook must reject malformed JSON');

  const tracking = await request('/api/track-order', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(tracking.status, 503, 'order tracking must fail closed when trusted edge IP identity is absent');

  const oversizedWebhook = await request('/api/payments/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ payload: 'x'.repeat(256 * 1024) }),
  });
  assert.equal(oversizedWebhook.status, 413, 'webhook must reject oversized payloads before signature processing');

  console.log(`API runtime security checks passed: ${unauthorized.length} unauthorized cases, tracking fail-closed, oversized webhook rejection.`);
} finally {
  server.kill('SIGTERM');
  await Promise.race([new Promise(resolve => server.once('exit', resolve)), delay(5000)]);
}
