import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';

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
  assert.match(source, /readJsonBodyLimited\(request, 256 \* 1024\)/);
  assert.match(source, /const rawBody = parsedBody\.text/);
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

test('every Admin API route enforces the shared verified Supabase Auth allowlist or is explicitly retired', () => {
  const root = resolve(process.cwd(), 'app/api/admin');
  const routeFiles = [];
  function walk(directory) {
    for (const entry of readdirSync(directory)) {
      const full = join(directory, entry);
      if (statSync(full).isDirectory()) {
        walk(full);
      }
      else if (entry === 'route.js') routeFiles.push(full);
    }
  }
  walk(root);
  assert.ok(routeFiles.length > 0, 'Admin API route inventory must not be empty');
  for (const full of routeFiles) {
    const source = readFileSync(full, 'utf8');
    const retired = /status:\s*410/.test(source) && /retired/i.test(source);
    assert.ok(retired || /isAdminRequest\(request\)/.test(source), full + ': Admin route must use verified allowlist authorization or be retired');
  }
});

test('all non-public customer API routes require a verified Supabase session', () => {
  const root = resolve(process.cwd(), 'app/api');
  const publicRoutes = new Set([
    resolve(root, 'track-order/route.js'),
    resolve(root, 'payments/webhook/route.js'),
    resolve(root, 'admin/products/orders/route.js')
  ]);
  const routeFiles = [];
  function walk(directory) {
    for (const entry of readdirSync(directory)) {
      const full = join(directory, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry === 'route.js') routeFiles.push(full);
    }
  }
  walk(root);
  for (const full of routeFiles) {
    if (publicRoutes.has(full)) continue;
    const source = readFileSync(full, 'utf8');
    assert.ok(/isAdminRequest\(request\)|auth\.getUser\(token\)/.test(source), full + ': customer/admin route must verify a Supabase session');
  }
});

test('order creation and online payment APIs bound request bodies before business-side effects', async () => {
  const order = read('app/api/orders/route.js');
  const payment = read('app/api/payments/create-order/route.js');
  for (const [path, source] of [['orders', order], ['payments', payment]]) {
    assert.match(source, /readJsonBodyLimited\(request, 16 \* 1024\)/, path + ': body must be byte-limited');
    assert.match(source, /length > 250/, path + ': delivery address length must be bounded');
    assert.match(source, /length > 80/, path + ': city and state lengths must be bounded');
  }
  assert.ok(order.indexOf('readJsonBodyLimited(request, 16 * 1024)') < order.indexOf('release_expired_payment_intents'), 'order cleanup must not run before request parsing');
});

test('Admin product image upload rejects invalid or oversized declared multipart bodies before parsing', () => {
  const source = read('app/api/admin/product-images/route.js');
  assert.match(source, /maximumRequestBytes = 8 \* 8 \* 1024 \* 1024 \+ 64 \* 1024/);
  assert.match(source, /Number\(contentLength\) > maximumRequestBytes/);
  assert.match(source, /status: 413/);
  assert.match(source, /readBodyBytesLimited\(request, maximumRequestBytes\)/);
  assert.match(source, /form = await boundedRequest\.formData\(\)/);
  assert.ok(source.indexOf('readBodyBytesLimited(request, maximumRequestBytes)') < source.indexOf('form = await boundedRequest.formData()'), 'streamed byte limit must run before multipart parsing');
  assert.ok(source.indexOf('Number(contentLength) > maximumRequestBytes') < source.indexOf('readBodyBytesLimited(request, maximumRequestBytes)'), 'declared size check must run before streamed body read');
});

test('Admin product gallery updates use atomic compare-and-swap RPC for upload and reorder', () => {
  const source = read('app/api/admin/product-images/route.js');
  assert.equal((source.match(/rpc\('update_product_image_gallery'/g) || []).length, 2);
  assert.match(source, /PRODUCT_GALLERY_CONFLICT/);
  const migration = read('supabase/migrations/20261218250000_stage01_product_gallery_cas.sql');
  assert.match(migration, /for update/i);
  assert.match(migration, /is distinct from/);
  assert.match(migration, /revoke all on function public\.update_product_image_gallery/);
  assert.match(migration, /grant execute on function public\.update_product_image_gallery.*to service_role/);
});


test('Admin products and orders APIs enforce bounded pagination and response windows', () => {
  const products = read('app/api/admin/products/route.js');
  const orders = read('app/api/admin/orders/route.js');
  for (const [name, source] of [['products', products], ['orders', orders]]) {
    assert.match(source, /Number\.isSafeInteger\(page\)/, name + ': validate page');
    assert.match(source, /pageSize > 100/, name + ': cap page size at 100');
    assert.match(source, /\.range\(from, to\)/, name + ': use database range pagination');
    assert.match(source, /count: 'exact'/, name + ': return total count');
    assert.match(source, /Cache-Control.*no-store/, name + ': disable caching of admin data');
  }
});

test('all JSON request parsing in API routes uses the bounded body reader', () => {
  const root = resolve(process.cwd(), 'app/api');
  const routeFiles = [];
  function walk(directory) {
    for (const entry of readdirSync(directory)) {
      const full = join(directory, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry === 'route.js') routeFiles.push(full);
    }
  }
  walk(root);
  for (const full of routeFiles) {
    const source = readFileSync(full, 'utf8');
    assert.doesNotMatch(source, /request\.json\s*\(/, full + ': raw request.json() bypasses body size limit');
  }
});

test('customer order and invoice reads are restricted to the authenticated owner', () => {
  const orders = read('app/api/account/orders/route.js');
  const invoice = read('app/api/account/orders/[id]/invoice/route.js');
  const returns = read('app/api/returns/route.js');
  assert.match(orders, /\.eq\('user_id', auth\.user\.id\)/);
  assert.match(invoice, /\.eq\('user_id', auth\.user\.id\)/);
  assert.match(returns, /order\.user_id !== auth\.user\.id/);
  assert.match(returns, /\.in\('order_id', batch\)/);
});

test('order tracking binds both order ID and registered phone using parameterized filters', () => {
  const source = read('app/api/track-order/route.js');
  assert.match(source, /UUID_PATTERN\.test\(orderId\)/);
  assert.match(source, /isValidIndianMobile\(phone\)/);
  assert.match(source, /\.eq\('id', orderId\)/);
  assert.match(source, /\.eq\('phone', phone\)/);
  assert.match(source, /consume_order_tracking_rate_limit/);
});

test('application data consumers use explicit database projections rather than SELECT star', () => {
  const roots = ['app', 'components', 'lib'].map(name => resolve(process.cwd(), name));
  const sourceFiles = [];
  function walk(directory) {
    for (const entry of readdirSync(directory)) {
      const full = join(directory, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(js|jsx|ts|tsx|mjs)$/.test(entry)) sourceFiles.push(full);
    }
  }
  for (const root of roots) walk(root);
  assert.ok(sourceFiles.length > 0, 'Application source inventory must not be empty');
  for (const full of sourceFiles) {
    const source = readFileSync(full, 'utf8');
    assert.doesNotMatch(source, /\.select\(\s*['"]\*['"]\s*\)/, full + ': Supabase SELECT * prevents safe projection compatibility review');
    assert.doesNotMatch(source, /\bselect\s+\*\s+from\s+/i, full + ': raw SQL SELECT * must be replaced with explicit columns');
  }
});

test('payment intent ownership and checkout identity are derived only from the verified Supabase session', () => {
  const verify = read('app/api/payments/verify/route.js');
  const checkout = read('app/api/payments/create-order/route.js');
  const cod = read('app/api/orders/route.js');
  assert.match(verify, /supabaseAdmin\.from\('payment_intents'\)[\s\S]*?\.eq\('user_id',\s*auth\.user\.id\)/);
  assert.doesNotMatch(verify, /body\.user_id|body\.customer_id/);
  assert.match(checkout, /user_id:\s*auth\.user\.id/);
  assert.match(checkout, /p_order:\s*checkoutOrder/);
  assert.match(checkout, /p_user_id:\s*auth\.user\.id/);
  assert.doesNotMatch(checkout, /body\.user_id|body\.customer_id/);
  assert.match(cod, /const user = authData\.user/);
  assert.match(cod, /user_id:\s*user\.id/);
  assert.doesNotMatch(cod, /body\.user_id/);
});

test('Merchant apparel attributes remain aligned across Admin save, storefront feed and projection', () => {
  const admin = read('app/api/admin/products/route.js');
  const feed = read('app/merchant-center/feed.xml/route.js');
  const mapper = read('lib/merchant-center.mjs');
  const projection = read('supabase/migrations/20261221131000_storefront_merchant_apparel_projection.sql');
  const columns = ['color','gender','age_group','item_group_id','product_type','google_product_category'];
  assert.match(admin, /apparelAttributeLimits = \{ color: 100, gender: 20, age_group: 20, item_group_id: 128, product_type: 250, google_product_category: 250 \}/,
    'Admin API limits must match Merchant Center field lengths and avoid silent feed truncation');
  for (const column of columns) {
    assert.match(admin, new RegExp('\\b' + column + '\\b'), 'Admin save/list must support ' + column);
    assert.match(feed, new RegExp('\\b' + column + '\\b'), 'Storefront feed must request ' + column);
    assert.match(mapper, new RegExp('\\b' + column + '\\b'), 'Merchant mapper must consume ' + column);
    assert.match(projection, new RegExp('\\b' + column + '\\b'), 'Storefront projection must expose ' + column);
  }
  assert.doesNotMatch(feed, /\.select\(['"]\*['"]\)/, 'Merchant feed must use an explicit projection');
});

test('Razorpay webhook replay protection uses unique event IDs and raw-body signature validation', () => {
  const route = read('app/api/payments/webhook/route.js');
  const migration = read('supabase/migrations/20261217201000_stage10_1_razorpay_hardening.sql');
  assert.match(route, /verifyRazorpayHmac\(rawBody, signature, secret\)/);
  assert.match(route, /x-razorpay-event-id/);
  assert.match(route, /process_razorpay_webhook/);
  assert.match(migration, /payment_webhook_events/);
  assert.match(migration, /on conflict/i);
});

test('service-role key usage is isolated from browser-facing source and admin HTML uses escaped React rendering', () => {
  const serverClient = read('lib/supabase.js');
  assert.match(serverClient, /^import ['"]server-only['"];/);
  assert.match(serverClient, /SUPABASE_SERVICE_ROLE_KEY/);
  const browserRoot = resolve(process.cwd(), 'app');
  const files = [];
  function walk(directory) {
    for (const entry of readdirSync(directory)) {
      const full = join(directory, entry);
      if (statSync(full).isDirectory()) {
        if (full === resolve(browserRoot, 'api')) continue; // API route handlers are server-only code.
        walk(full);
      }
      else if (/\.(js|jsx|ts|tsx)$/.test(entry)) files.push(full);
    }
  }
  walk(browserRoot);
  for (const full of files) {
    const source = readFileSync(full, 'utf8');
    assert.doesNotMatch(source, /SUPABASE_SERVICE_ROLE_KEY/, full + ': service-role environment key referenced by app source');
    assert.doesNotMatch(source, /dangerouslySetInnerHTML/, full + ': avoid raw HTML injection sink');
  }
});

test('customer returns API paginates large order histories and bounds return lookup batches', () => {
  const source = read('app/api/returns/route.js');
  assert.match(source, /ORDER_PAGE_SIZE = 500/);
  assert.match(source, /\.range\(offset, offset \+ ORDER_PAGE_SIZE - 1\)/);
  assert.match(source, /\.order\('id', \{ ascending: false \}\)/, 'pagination must use a stable ID tie-breaker');
  assert.match(source, /RETURN_ID_BATCH_SIZE = 100/);
  assert.match(source, /offset \+= RETURN_ID_BATCH_SIZE/);
  assert.match(source, /\.in\('order_id', batch\)/);
});

test('JSON-LD renderer escapes HTML-significant characters before script insertion', () => {
  const source = read('components/JsonLd.js');
  assert.ok(source.includes('JSON.stringify(data)'));
  assert.ok(source.includes('u003c'));
  assert.ok(source.includes('u003e'));
  assert.ok(source.includes('u0026'));
  assert.equal((source.match(/dangerouslySetInnerHTML/g) || []).length, 1);
});
