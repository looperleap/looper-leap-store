import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProductStructuredData } from './product-seo.mjs';

const siteUrl = 'https://www.looperleap.com';

test('product offer uses INR and does not invent availability when stock is unknown', () => {
  const schema = buildProductStructuredData({
    id: 'synthetic-product',
    slug: 'kids-cotton-tee',
    name: 'Kids Cotton Tee',
    description: 'Soft cotton tee',
    category: 'Boys',
    mrp: 499,
    sale_price: 399,
    is_on_sale: true,
    in_stock: null,
    sizes: ['2-3Y', '3-4Y'],
  }, siteUrl);

  assert.equal(schema['@type'], 'Product');
  assert.equal(schema.brand.name, 'LOOPER LEAP');
  assert.equal(schema.offers.priceCurrency, 'INR');
  assert.equal(schema.offers.price, '399.00');
  assert.equal(schema.offers.availability, undefined);
  assert.equal(schema.aggregateRating, undefined);
  assert.equal(schema.offers.url, 'https://www.looperleap.com/product/kids-cotton-tee');
});

test('product offer reports verified in-stock and out-of-stock states only', () => {
  const base = { slug: 'test-product', name: 'Test Product', mrp: 100, sale_price: 100 };
  assert.equal(buildProductStructuredData({ ...base, in_stock: true }, siteUrl).offers.availability, 'https://schema.org/InStock');
  assert.equal(buildProductStructuredData({ ...base, in_stock: false }, siteUrl).offers.availability, 'https://schema.org/OutOfStock');
});
