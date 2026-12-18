import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCustomerListParams } from './admin-customers.mjs';

const params = (value = '') => new URLSearchParams(value);

test('customer list defaults to page 1, 25 rows and stable newest-first sorting', () => {
  assert.deepEqual(parseCustomerListParams(params()).value, {
    page: 1, pageSize: 25, search: '', sortBy: 'created_at', sortDirection: 'desc', emailStatus: 'all'
  });
});

test('customer list accepts maximum page size and supported search/sort fields', () => {
  assert.deepEqual(parseCustomerListParams(params('page=3&page_size=100&search=Anand&sort_by=name&sort_direction=asc&email_status=verified')).value, {
    page: 3, pageSize: 100, search: 'Anand', sortBy: 'name', sortDirection: 'asc', emailStatus: 'verified'
  });
});

test('customer list rejects invalid page and page size values', () => {
  for (const value of ['page=0', 'page=-1', 'page=1.5', 'page=100001', 'page=abc']) {
    assert.ok(parseCustomerListParams(params(value)).error, value);
  }
  for (const value of ['page_size=0', 'page_size=101', 'page_size=1.2', 'page_size=abc']) {
    assert.ok(parseCustomerListParams(params(value)).error, value);
  }
});

test('customer list rejects excessive search and unsupported sort values', () => {
  assert.match(parseCustomerListParams(params('search=' + 'x'.repeat(101))).error, /100 characters/);
  assert.match(parseCustomerListParams(params('sort_by=password')).error, /Sort field/);
  assert.match(parseCustomerListParams(params('sort_direction=random')).error, /Sort direction/);
  assert.match(parseCustomerListParams(params('email_status=blocked')).error, /Email status/);
});
