import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createOrderTrackingClientKey,
  createOrderTrackingTargetKey,
  getOrderTrackingClientIp
} from './order-tracking-rate-limit.mjs';

const headers = (values) => ({ get: (name) => values[name.toLowerCase()] ?? null });

test('order tracking prefers a valid edge-provided real IP', () => {
  assert.equal(getOrderTrackingClientIp(headers({
    'x-real-ip': '203.0.113.10',
    'x-forwarded-for': '198.51.100.2, 192.0.2.3'
  })), '203.0.113.10');
});

test('order tracking safely falls back to the first valid forwarded IP', () => {
  assert.equal(getOrderTrackingClientIp(headers({
    'x-real-ip': 'not-an-ip',
    'x-forwarded-for': '198.51.100.2, 192.0.2.3'
  })), '198.51.100.2');
});

test('order tracking refuses missing or malformed client IPs', () => {
  assert.equal(getOrderTrackingClientIp(headers({ 'x-forwarded-for': 'not-an-ip' })), null);
  assert.equal(getOrderTrackingClientIp(headers({})), null);
});

test('order tracking HMAC keys are stable, opaque and secret-dependent', () => {
  const ip = '203.0.113.10';
  const secret = 'test-only-secret-value-that-is-longer-than-32-characters';
  const first = createOrderTrackingClientKey(ip, secret);
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.equal(createOrderTrackingClientKey(ip, secret), first);
  assert.notEqual(createOrderTrackingClientKey(ip, secret + '-rotated'), first);
  assert.notEqual(first, ip);
});

test('order tracking HMAC rejects weak secrets and invalid IPs', () => {
  assert.throws(() => createOrderTrackingClientKey('203.0.113.10', 'short'), /at least 32/);
  assert.throws(() => createOrderTrackingClientKey('not-an-ip', 'a'.repeat(40)), /valid client IP/);
});

test('order tracking target keys bind to one order without storing the order ID', () => {
  const secret = 'test-only-secret-value-that-is-longer-than-32-characters';
  const orderId = '00000000-0000-4000-8000-000000000001';
  const key = createOrderTrackingTargetKey(orderId, secret);
  assert.match(key, /^[a-f0-9]{64}$/);
  assert.notEqual(key, orderId);
  assert.equal(createOrderTrackingTargetKey(orderId, secret), key);
  assert.notEqual(createOrderTrackingTargetKey('00000000-0000-4000-8000-000000000002', secret), key);
});
