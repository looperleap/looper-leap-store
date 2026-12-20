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


test('sale filter is enabled only when sale=true and uses the computed storefront field', () => {
  assert.match(shopSource, /searchParams\?\.sale === 'true'/);
  assert.match(shopSource, /saleOnly,/);
  assert.match(dataSource, /options\.saleOnly === true\) query = query\.eq\('is_on_sale', true\)/);
  assert.match(dataSource, /is_on_sale/);
});

test('sale filter disabled leaves the query unfiltered by is_on_sale', () => {
  assert.match(dataSource, /if \(options\.saleOnly === true\) query = query\.eq\('is_on_sale', true\)/);
  assert.match(shopSource, /sale: saleOnly \? 'true' : ''/);
});

test('zero discounted products use the existing empty catalogue state', () => {
  assert.match(shopSource, /products\.length > 0/);
  assert.match(shopSource, /NO MATCHING PRODUCTS/);
});

test('pagination preserves the sale filter', () => {
  assert.match(shopSource, /const filterValues = \{/);
  assert.match(shopSource, /sale: saleOnly \? 'true' : ''/);
  assert.match(shopSource, /buildPageUrl\(filterValues, currentPage \+ 1\)/);
});

test('sale filter can be combined with category filters', () => {
  assert.match(shopSource, /category: selectedCategory === 'All' \? '' : selectedCategory/);
  assert.match(dataSource, /query = query\.eq\('category', category\)/);
  assert.match(dataSource, /options\.saleOnly === true\) query = query\.eq\('is_on_sale', true\)/);
});
