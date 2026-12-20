import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dataSource = readFileSync(new URL('./data.js', import.meta.url), 'utf8');
const shopSource = readFileSync(new URL('../app/shop/page.js', import.meta.url), 'utf8');

test('public catalog reads are bounded and fetch one look-ahead row only', () => {
  assert.match(dataSource, /const DEFAULT_PAGE_SIZE = 24/);
  assert.match(dataSource, /const MAX_PAGE_SIZE = 48/);
  assert.match(dataSource, /query\.range\(from, from \+ pageSize\)/);
  assert.match(dataSource, /hasMore: rows\.length > pageSize/);
  assert.doesNotMatch(dataSource, /\.select\([^)]*\)\s*;\s*\n\s*return/);
});

test('product detail uses a direct active slug lookup, not a full catalog scan', () => {
  const detail = dataSource.slice(dataSource.indexOf('export async function getProduct('));
  assert.match(detail, /\.eq\('is_active', true\)/);
  assert.match(detail, /\.eq\('slug', safeSlug\)/);
  assert.match(detail, /\.maybeSingle\(\)/);
  assert.doesNotMatch(detail, /export async function getProducts\(/);
});

test('shop filters are passed to the database and pagination is bounded', () => {
  assert.match(shopSource, /getCatalogPage\(/);
  assert.match(shopSource, /styleTerms: terms/);
  assert.match(shopSource, /pageSize: 24/);
  assert.match(shopSource, /hasMore &&/);
  assert.match(shopSource, /rel="next"/);
});

test('catalog query normalizes search input and caps page size and page number', () => {
  assert.match(dataSource, /normalizeSearch\(value\)/);
  assert.match(dataSource, /slice\(0, 80\)/);
  assert.match(dataSource, /Math\.min\(size, MAX_PAGE_SIZE\)/);
  assert.match(dataSource, /Math\.min\(page, MAX_PAGE_NUMBER\)/);
});


test('Offers uses database-side sale_price below MRP filtering without a migration', () => {
  assert.match(dataSource, /options\.offers === true/);
  assert.match(dataSource, /\.gt\('sale_price', 0\)\.lt\('sale_price', 'mrp'\)/);
  assert.match(shopSource, /offers: offersOnly/);
  assert.match(shopSource, /searchParams\?\.collection === 'offers'/);
});

test('Offers and catalog pagination retain bounded page limits and look-ahead behavior', () => {
  assert.match(dataSource, /const MAX_PAGE_SIZE = 48/);
  assert.match(dataSource, /query\.range\(from, from \+ pageSize\)/);
  assert.match(dataSource, /hasMore: rows\.length > pageSize/);
  assert.match(shopSource, /pageSize: 24/);
  assert.match(shopSource, /buildPageUrl\(filterValues, currentPage \+ 1\)/);
});
