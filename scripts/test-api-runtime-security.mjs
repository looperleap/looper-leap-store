import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer, request as httpRequest } from 'node:http';

const port = Number(process.env.SECURITY_TEST_PORT || 3217);
const origin = `http://127.0.0.1:${port}`;
const customerA = '00000000-0000-4000-8000-000000000001';
const customerB = '00000000-0000-4000-8000-000000000002';
const orderA = '10000000-0000-4000-8000-000000000001';
const orderB = '10000000-0000-4000-8000-000000000002';
const largeCustomerId = '00000000-0000-4000-8000-000000000003';
const largeOrderIds = Array.from({ length: 1205 }, (_, index) => `30000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`);
const rateCounts = new Map();
const mockLargeRequests = [];
const mockClientErrors = [];
const mockRpcCalls = [];
let nextServerOutput = '';
let nextServerExit = null;
const mockSupabase = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1:54321');
  if (url.pathname === '/rest/v1/orders' && url.searchParams.get('user_id') === `eq.${largeCustomerId}`) {
    mockLargeRequests.push({ path: url.pathname, requestTargetBytes: Buffer.byteLength(req.url), offset: url.searchParams.get('offset'), limit: url.searchParams.get('limit') });
  }
  if (url.pathname === '/rest/v1/order_returns' && url.searchParams.toString().includes('30000000-0000-4000-8000-')) {
    mockLargeRequests.push({ path: url.pathname, requestTargetBytes: Buffer.byteLength(req.url), offset: url.searchParams.get('offset'), limit: url.searchParams.get('limit') });
  }
  const send = (status, value) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(value));
  };
  if (url.pathname === '/auth/v1/user') {
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    const users = {
      'admin-token': { id: customerA, email: 'admin@example.com', email_confirmed_at: '2026-01-01T00:00:00Z' },
      'customer-a-token': { id: customerA, email: 'customer-a@example.com', email_confirmed_at: '2026-01-01T00:00:00Z' },
      'customer-b-token': { id: customerB, email: 'customer-b@example.com', email_confirmed_at: '2026-01-01T00:00:00Z' },
      'large-customer-token': { id: largeCustomerId, email: 'large-customer@example.com', email_confirmed_at: '2026-01-01T00:00:00Z' },
    };
    return users[token] ? send(200, users[token]) : send(401, { message: 'Invalid token' });
  }
  if (url.pathname === '/rest/v1/rpc/consume_order_tracking_rate_limit') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const input = JSON.parse(raw || '{}');
    mockRpcCalls.push({ keyPresent: Boolean(input.p_key_hash), limit: input.p_limit });
    const count = (rateCounts.get(input.p_key_hash) || 0) + 1;
    rateCounts.set(input.p_key_hash, count);
    return send(200, { allowed: count <= Number(input.p_limit), remaining: Math.max(0, Number(input.p_limit) - count), retry_after: 900 });
  }
  if (url.pathname === '/rest/v1/rpc/begin_payment_checkout_attempt') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const input = JSON.parse(raw || '{}');
    mockRpcCalls.push({ rpc: 'begin_payment_checkout_attempt', user_id: input.p_order?.user_id, order_id: input.p_order?.order_id || null });
    return send(400, { message: 'CI intentionally stops before any gateway call' });
  }
  if (url.pathname === '/rest/v1/rpc/process_razorpay_webhook') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const input = JSON.parse(raw || '{}');
    mockRpcCalls.push({ rpc: 'process_razorpay_webhook', event_id: input.p_event_id });
    return send(200, { duplicate: true, result: 'already_processed' });
  }
  if (url.pathname === '/rest/v1/payment_intents') {
    const userFilter = url.searchParams.get('user_id');
    const orderFilter = url.searchParams.get('gateway_order_id');
    mockRpcCalls.push({ lookup: 'payment_intents', user_id: userFilter, gateway_order_id: orderFilter });
    if (userFilter === 'eq.' + customerB && orderFilter === 'eq.order_customer_b') {
      return send(200, [{ id: 'intent-b', user_id: customerB, total_amount: 499, status: 'Reserved' }]);
    }
    return send(200, []);
  }
  if (url.pathname === '/rest/v1/rpc/cancel_order_and_restore_stock') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const input = JSON.parse(raw || '{}');
    mockRpcCalls.push({ rpc: 'cancel_order_and_restore_stock', user_id: input.p_user_id, order_id: input.p_order_id });
    if (input.p_user_id !== customerA || input.p_order_id !== orderA) {
      return send(400, { message: 'Order not found' });
    }
    return send(200, { id: orderA, status: 'Cancelled' });
  }
  if (url.pathname === '/rest/v1/orders') {
    const userFilter = url.searchParams.get('user_id');
    const idFilter = url.searchParams.get('id');
    if (userFilter === `eq.${largeCustomerId}` && !idFilter) {
      // Emulate PostgREST's configured 1,000-row response cap unless the
      // client explicitly requests a Range window.
      const start = Number(url.searchParams.get('offset') || 0);
      const limit = Number(url.searchParams.get('limit') || 1000);
      const end = start + limit - 1;
      const rows = largeOrderIds.slice(start, end + 1).map((id) => ({ id, user_id: largeCustomerId }));
      res.writeHead(200, { 'content-type': 'application/json', 'content-range': `${start}-${start + rows.length - 1}/1205` });
      return res.end(JSON.stringify(rows));
    }
    if (url.searchParams.has('select') && userFilter === `eq.${customerA}` && !idFilter) {
      return send(200, [{ id: orderA, user_id: customerA, status: 'Delivered', phone: '9876543210' }]);
    }
    if (idFilter === `eq.${orderB}`) {
      return send(200, userFilter === `eq.${customerA}` ? [] : [{ id: orderB, user_id: customerB, status: 'Delivered', phone: '9876543211' }]);
    }
    if (idFilter === `eq.${orderA}`) return send(200, [{ id: orderA, user_id: customerA, status: 'Delivered', phone: '9876543210' }]);
    if (idFilter) return send(200, []);
    if (userFilter === `eq.${customerA}`) {
      return send(200, [{ id: orderA, user_id: customerA, status: 'Delivered', phone: '9876543210' }]);
    }
    return send(200, [
      { id: orderA, user_id: customerA, status: 'Delivered', phone: '9876543210' },
      { id: orderB, user_id: customerB, status: 'Delivered', phone: '9876543211' },
    ]);
  }
  if (url.pathname === '/rest/v1/order_returns') {
    const ids = url.searchParams.get('order_id') || '';
    if (ids.includes('30000000-0000-4000-8000-')) {
      const start = Number(url.searchParams.get('offset') || 0);
      const limit = Number(url.searchParams.get('limit') || 1000);
      const end = start + limit - 1;
      const rows = largeOrderIds.filter((id) => ids.includes(id)).slice(start, end + 1)
        .map((id) => ({ id: `return-${id.slice(-12)}`, order_id: id, status: 'Requested' }));
      res.writeHead(200, { 'content-type': 'application/json', 'content-range': `${start}-${start + rows.length - 1}/1205` });
      return res.end(JSON.stringify(rows));
    }
    return send(200, ids.includes(orderB) ? [{ id: 'return-b', order_id: orderB, status: 'Requested' }] :
      ids.includes(orderA) ? [{ id: 'return-a', order_id: orderA, status: 'Requested' }] : []);
  }
  if (url.pathname === '/rest/v1/products') {
    if (url.searchParams.get('id')?.includes('in.(')) {
      return send(200, [{ id: '40000000-0000-4000-8000-000000000001', name: 'CI Baby Set', slug: 'ci-baby-set', category: 'Baby', mrp: 599, sale_price: 499 }]);
    }
    return send(200, []);
  }
  if (url.pathname.startsWith('/rest/v1/')) return send(200, []);
  return send(404, { message: 'Mock route not found' });
});
mockSupabase.on('clientError', (error, socket) => {
  mockClientErrors.push({ code: error.code || 'UNKNOWN', message: error.message });
  socket.end('HTTP/1.1 400 Bad Request\\r\\nConnection: close\\r\\n\\r\\n');
});
await new Promise((resolve, reject) => {
  mockSupabase.once('error', reject);
  mockSupabase.listen(54321, '127.0.0.1', resolve);
});
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)], {
  stdio: ['ignore', 'pipe', 'pipe'],
  env: {
    ...process.env,
    PORT: String(port),
    NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'ci-placeholder-anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'ci-placeholder-service-role-key',
    ORDER_TRACKING_RATE_LIMIT_SECRET: 'ci-order-tracking-secret-placeholder-32chars',
    ADMIN_EMAILS: 'admin@example.com',
    RAZORPAY_KEY_ID: 'rzp_test_ci_placeholder',
    RAZORPAY_KEY_SECRET: 'ci-placeholder-razorpay-secret',
    RAZORPAY_WEBHOOK_SECRET: 'ci-placeholder-webhook-secret',
  },
});
server.stdout.on('data', chunk => { nextServerOutput = (nextServerOutput + chunk.toString()).slice(-6000); });
server.stderr.on('data', chunk => { nextServerOutput = (nextServerOutput + chunk.toString()).slice(-6000); });
server.on('exit', (code, signal) => { nextServerExit = { code, signal }; });

async function request(path, options = {}) {
  return new Promise((resolve, reject) => {
    const headers = Object.fromEntries(new Headers(options.headers || {}).entries());
    const req = httpRequest(new URL(origin + path), {
      method: options.method || 'GET',
      headers,
      agent: false,
      signal: options.signal,
    }, (res) => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const body = Buffer.concat(chunks);
        resolve({
          status: res.statusCode || 0,
          headers: new Headers(res.headers),
          json: async () => JSON.parse(body.toString('utf8')),
          text: async () => body.toString('utf8'),
        });
      });
    });
    req.on('error', reject);
    if (options.body !== undefined && options.body !== null) req.write(options.body);
    req.end();
  });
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

  const adminProtectedMethods = [
    ['GET', '/api/admin/products'], ['POST', '/api/admin/products'], ['DELETE', '/api/admin/products'],
    ['GET', '/api/admin/orders'], ['PATCH', '/api/admin/orders'],
    ['GET', '/api/admin/customers'],
    ['GET', '/api/admin/coupons'], ['POST', '/api/admin/coupons'], ['PATCH', '/api/admin/coupons'], ['DELETE', '/api/admin/coupons'],
    ['GET', '/api/admin/invoices'], ['POST', '/api/admin/invoices'],
    ['GET', '/api/admin/marketing'],
    ['POST', '/api/admin/payments/reconcile'],
    ['POST', '/api/admin/product-images'], ['PUT', '/api/admin/product-images'],
    ['GET', '/api/admin/returns'], ['PATCH', '/api/admin/returns'],
  ];
  for (const [method, path] of adminProtectedMethods) {
    const anonymous = await request(path, { method });
    assert.equal(anonymous.status, 401, 'Anonymous access must be rejected by ' + method + ' ' + path);
    const nonAdmin = await request(path, { method, headers: { authorization: 'Bearer customer-a-token' } });
    assert.equal(nonAdmin.status, 401, 'Non-admin Customer A must be rejected by ' + method + ' ' + path);
    for (const token of ['expired-token', 'malformed-token']) {
      const invalidSession = await request(path, { method, headers: { authorization: 'Bearer ' + token } });
      assert.equal(invalidSession.status, 401, token + ' must be rejected by ' + method + ' ' + path);
    }
  }

  for (const [method, path] of unauthorized) {
    const response = await request(path, { method });
    assert.equal(response.status, 401, `${method} ${path} must reject unauthenticated access`);
  }


  // Authenticated customer isolation: list orders and returns only for A,
  // reject B's invoice and return request when using A's access token.
  const customerHeaders = { authorization: 'Bearer customer-a-token' };
  const customerOrders = await request('/api/account/orders', { headers: customerHeaders });
  assert.equal(customerOrders.status, 200, 'Customer A can read their own orders');
  const customerOrdersBody = await customerOrders.json();
  assert.deepEqual(customerOrdersBody.orders.map(order => order.id), [orderA], 'Customer A must not receive Customer B orders');

  const foreignInvoice = await request(`/api/account/orders/${orderB}/invoice`, { headers: customerHeaders });
  assert.equal(foreignInvoice.status, 404, 'Customer A cannot access Customer B invoice');

  const customerReturns = await request('/api/returns', { headers: customerHeaders });
  assert.equal(customerReturns.status, 200, 'Customer A can read their own returns');
  const customerReturnsBody = await customerReturns.json();
  assert.deepEqual(customerReturnsBody.returns.map(item => item.order_id), [orderA], 'Customer A must not receive Customer B returns');

  const foreignReturn = await request('/api/returns', {
    method: 'POST',
    headers: { ...customerHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({ order_id: orderB, reason: 'The item is not the expected size.' }),
  });
  assert.equal(foreignReturn.status, 404, 'Customer A cannot create a return for Customer B order');

  const foreignCancellation = await request('/api/orders/cancel', {
    method: 'POST',
    headers: { ...customerHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({ order_id: orderB, user_id: customerB }),
  });
  assert.equal(foreignCancellation.status, 409, 'Customer A cannot cancel Customer B order');
  assert.equal(mockRpcCalls.at(-1)?.user_id, customerA, 'Cancellation RPC identity must come from Customer A verified session, not request body');

  const ownCancellation = await request('/api/orders/cancel', {
    method: 'POST',
    headers: { ...customerHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({ order_id: orderA, user_id: customerB }),
  });
  assert.equal(ownCancellation.status, 200, 'Customer A can cancel their own eligible order');
  assert.equal(mockRpcCalls.at(-1)?.user_id, customerA, 'Forged Customer B body identity must not change cancellation RPC identity');



  // Admin allowlist: an authenticated customer is denied, an allowlisted
  // confirmed admin is accepted.
  const nonAdmin = await request('/api/admin/products', { headers: { authorization: 'Bearer customer-a-token' } });
  assert.equal(nonAdmin.status, 401, 'Non-admin authenticated user must be denied admin route');

  const spoofedAdminHeader = await request('/api/admin/products', {
    headers: { authorization: 'Bearer customer-a-token', 'x-user-role': 'admin' },
  });
  assert.equal(spoofedAdminHeader.status, 401, 'Client-supplied admin role headers must not grant access');

  const spoofedAdminBody = await request('/api/admin/coupons', {
    method: 'POST',
    headers: { authorization: 'Bearer customer-a-token', 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'admin', admin_email: 'admin@example.com', code: 'SPOOF10', discount_type: 'percent', discount_value: 10 }),
  });
  assert.equal(spoofedAdminBody.status, 401, 'Request-body admin identity must not grant access');

  for (const token of ['expired-token', 'malformed-token']) {
    for (const [method, path] of [
      ['GET', '/api/admin/products'],
      ['GET', '/api/account/orders'],
      ['POST', '/api/orders/cancel'],
      ['POST', '/api/payments/verify'],
      ['GET', '/api/returns'],
    ]) {
      const response = await request(path, {
        method,
        headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
        ...(method === 'POST' ? { body: '{}' } : {}),
      });
      assert.equal(response.status, 401, token + ' must be rejected by ' + method + ' ' + path);
    }
  }
  // Customer A cannot verify a payment intent owned by Customer B. The
  // request body deliberately spoofs B's user ID; the route must query A's
  // verified session identity and stop before any gateway request.
  const foreignPaymentOrder = 'order_customer_b';
  const foreignPaymentId = 'pay_customer_b';
  const paymentSignature = createHmac('sha256', 'ci-placeholder-razorpay-secret')
    .update(foreignPaymentOrder + '|' + foreignPaymentId).digest('hex');
  const foreignPayment = await request('/api/payments/verify', {
    method: 'POST',
    headers: { ...customerHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({
      razorpay_order_id: foreignPaymentOrder,
      razorpay_payment_id: foreignPaymentId,
      razorpay_signature: paymentSignature,
      user_id: customerB,
    }),
  });
  assert.equal(foreignPayment.status, 404, 'Customer A cannot verify Customer B payment intent');
  assert.ok(mockRpcCalls.some(call => call.lookup === 'payment_intents' && call.user_id === 'eq.' + customerA),
    'Payment intent lookup must be scoped to Customer A verified session');
  assert.equal(mockRpcCalls.some(call => call.lookup === 'payment_intents' && call.user_id === 'eq.' + customerB), false,
    'Forged Customer B body identity must never become payment lookup identity');

  // Checkout must bind the order to Customer A's verified session even when
  // the client supplies Customer B's user_id/order_id. The mock deliberately
  // rejects the reservation before any Razorpay network request.
  const checkoutResponse = await request('/api/payments/create-order', {
    method: 'POST',
    headers: { ...customerHeaders, 'content-type': 'application/json' },
    body: JSON.stringify({
      user_id: customerB,
      order_id: orderB,
      customer_name: 'Customer A',
      phone: '9876543210',
      address: '1 Test Street',
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      pincode: '641001',
      idempotency_key: '50000000-0000-4000-8000-000000000001',
      items: [{ id: '40000000-0000-4000-8000-000000000001', size: '6-9M', quantity: 1 }],
    }),
  });
  assert.equal(checkoutResponse.status, 409, 'Mock checkout must stop at reservation boundary before gateway access');
  assert.equal(mockRpcCalls.at(-1)?.rpc, 'begin_payment_checkout_attempt');
  assert.equal(mockRpcCalls.at(-1)?.user_id, customerA, 'Checkout RPC must receive Customer A verified session identity');
  assert.equal(mockRpcCalls.at(-1)?.order_id, null, 'Client-supplied order identity must not be forwarded as checkout authority');

  // A valid signed webhook with a repeated provider event ID is routed to the
  // idempotent RPC; invalid HMAC must be rejected before the RPC is invoked.
  const webhookBody = JSON.stringify({ event: 'order.paid', payload: {} });
  const invalidSignatureWebhook = await request('/api/payments/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-razorpay-signature': '0'.repeat(64), 'x-razorpay-event-id': 'evt-ci-replay' },
    body: webhookBody,
  });
  assert.equal(invalidSignatureWebhook.status, 400, 'Webhook must reject invalid HMAC');
  const validWebhookSignature = createHmac('sha256', 'ci-placeholder-webhook-secret').update(webhookBody).digest('hex');
  const replayedWebhook = await request('/api/payments/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-razorpay-signature': validWebhookSignature, 'x-razorpay-event-id': 'evt-ci-replay' },
    body: webhookBody,
  });
  assert.equal(replayedWebhook.status, 200, 'Signed replay event should be acknowledged');
  assert.equal((await replayedWebhook.json()).duplicate, true, 'Duplicate provider event should be reported as duplicate');
  assert.ok(mockRpcCalls.some(call => call.rpc === 'process_razorpay_webhook' && call.event_id === 'evt-ci-replay'),
    'Verified webhook event ID must be passed to idempotent RPC');

  const admin = await request('/api/admin/products', { headers: { authorization: 'Bearer admin-token' } });
  assert.equal(admin.status, 200, 'Confirmed allowlisted admin must access admin route');

  // Chunked multipart upload with no Content-Length must be rejected by the
  // streamed byte limiter before multipart parsing or any Storage write.
  let sent = 0;
  const oversizedStream = new ReadableStream({
    pull(controller) {
      if (sent > 64 * 1024 * 1024 + 1024 * 1024) {
        controller.close();
        return;
      }
      controller.enqueue(new Uint8Array(1024 * 1024));
      sent += 1024 * 1024;
    },
  });
  const oversizedRequest = new Request(origin + '/api/admin/product-images', {
    method: 'POST',
    headers: { authorization: 'Bearer admin-token', 'content-type': 'multipart/form-data; boundary=ci-boundary' },
    body: oversizedStream,
    duplex: 'half',
  });
  assert.equal(oversizedRequest.headers.get('content-length'), null, 'Oversized upload test must omit Content-Length');
  const oversizedUpload = await fetch(oversizedRequest, { redirect: 'manual' });
  assert.equal(oversizedUpload.status, 413, 'Streamed multipart upload above 64 MiB must be rejected');

  // A customer with 1,205 orders must receive all matching return records.
  // The mock PostgREST endpoint applies a 1,000-row cap unless the route
  // explicitly paginates with Range headers, reproducing the common default.
  let largeHistory;
  try {
    largeHistory = await request('/api/returns', {
      headers: { authorization: 'Bearer large-customer-token' },
      signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    console.log('Large-history runtime diagnostics:', JSON.stringify({ error: error.message, mockLargeRequests, mockClientErrors }));
    throw error;
  }
  const largeHistoryText = await largeHistory.text();
  if (largeHistory.status !== 200) console.log('Large-history runtime diagnostics:', JSON.stringify({ status: largeHistory.status, response: largeHistoryText, mockLargeRequests, mockClientErrors }));
  assert.equal(largeHistory.status, 200, 'Large-history customer can read their returns');
  const largeHistoryBody = JSON.parse(largeHistoryText);
  assert.equal(largeHistoryBody.returns.length, 1205, 'Returns GET must paginate customer order and return records beyond the 1,000-row cap');

  // Runtime enforcement of both tracking limits: ten per trusted IP and five
  // per target order. A 404 lookup still consumes the attempt, as intended.
  for (let index = 1; index <= 11; index += 1) {
    const id = `20000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
    let response;
    try {
      response = await request('/api/track-order', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-real-ip': '198.51.100.77' },
        body: JSON.stringify({ order_id: id, phone: '9876543210' }),
      });
    } catch (error) {
      console.log('Tracking runtime diagnostics:', JSON.stringify({ index, nextServerExit, nextServerOutput, mockRpcCalls, mockClientErrors }));
      throw error;
    }
    assert.equal(response.status, index === 11 ? 429 : 404, `IP rate limit attempt ${index}`);
  }
  for (let index = 1; index <= 6; index += 1) {
    const response = await request('/api/track-order', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-real-ip': `198.51.100.${100 + index}` },
      body: JSON.stringify({ order_id: '20000000-0000-4000-8000-000000000999', phone: '9876543211' }),
    });
    assert.equal(response.status, index === 6 ? 429 : 404, `per-order rate limit attempt ${index}`);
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

  console.log(`API runtime security checks passed: ${unauthorized.length} unauthenticated cases, customer isolation (orders/invoices/returns/payment intents/checkout identity), admin allowlist positive/negative, webhook HMAC and replay RPC, streamed multipart limit without Content-Length, tracking IP/target rate limits, tracking fail-closed, oversized webhook rejection.`);
} finally {
  server.kill('SIGTERM');
  await Promise.race([new Promise(resolve => server.once('exit', resolve)), delay(5000)]);
  await new Promise(resolve => {
    const timeout = setTimeout(resolve, 3000);
    mockSupabase.close(() => {
      clearTimeout(timeout);
      resolve();
    });
    mockSupabase.closeAllConnections?.();
  });
}
