import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRIVATE_ROUTE_METADATA } from './private-route-metadata.mjs';

test('private customer, checkout, tracking and admin routes are noindex', () => {
  assert.equal(PRIVATE_ROUTE_METADATA.robots.index, false);
  assert.equal(PRIVATE_ROUTE_METADATA.robots.follow, false);
  assert.equal(PRIVATE_ROUTE_METADATA.robots.googleBot.index, false);
  assert.equal(PRIVATE_ROUTE_METADATA.robots.googleBot.follow, false);

  for (const route of ['account', 'cart', 'checkout', 'track-order', 'wishlist', 'admin', 'reset-password']) {
    const layout = readFileSync(new URL(`../app/${route}/layout.js`, import.meta.url), 'utf8');
    assert.match(layout, /PRIVATE_ROUTE_METADATA/, `${route} must inherit private noindex metadata`);
  }
});
