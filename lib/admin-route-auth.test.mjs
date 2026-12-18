import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const adminRoutes = [
  'app/api/admin/coupons/route.js',
  'app/api/admin/customers/route.js',
  'app/api/admin/invoices/route.js',
  'app/api/admin/marketing/route.js',
  'app/api/admin/orders/route.js',
  'app/api/admin/payments/reconcile/route.js',
  'app/api/admin/product-images/route.js',
  'app/api/admin/products/orders/route.js',
  'app/api/admin/products/route.js',
  'app/api/admin/returns/route.js'
];

test('every active Admin API handler checks verified Supabase admin authorization before database access', () => {
  for (const route of adminRoutes) {
    const source = readFileSync(resolve(process.cwd(), route), 'utf8');
    const handlers = [...source.matchAll(/export async function (GET|POST|PATCH|PUT|DELETE)\\s*\\(/g)].length;
    assert.ok(handlers > 0, `${route}: expected exported HTTP handlers`);

    if (source.includes('This legacy endpoint has been retired')) {
      assert.match(source, /status:\\s*410/);
      continue;
    }

    const guards = (source.match(/await isAdminRequest\\(request\\)/g) || []).length;
    assert.equal(guards, handlers, `${route}: every handler must enforce admin authorization`);
    assert.match(source, /from ['\"]@\\/lib\\/admin-auth['\"]/);
    const firstGuard = source.indexOf('await isAdminRequest(request)');
    const firstDatabaseCall = source.search(/supabaseAdmin\\.(?:from|rpc|storage)\\(/);
    if (firstDatabaseCall >= 0) assert.ok(firstGuard >= 0 && firstGuard < firstDatabaseCall, `${route}: authorization must precede database access`);
  }
});
