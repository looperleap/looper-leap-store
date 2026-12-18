import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';

export const ORDER_TRACKING_RATE_LIMIT = 10;
export const ORDER_TRACKING_TARGET_RATE_LIMIT = 5;
export const ORDER_TRACKING_RATE_WINDOW_SECONDS = 15 * 60;

export function getOrderTrackingClientIp(headers) {
  const realIp = String(headers?.get?.('x-real-ip') || '').trim();
  if (realIp && isIP(realIp)) return realIp;

  const forwarded = String(headers?.get?.('x-forwarded-for') || '');
  const firstForwarded = forwarded.split(',')[0]?.trim() || '';
  if (firstForwarded && isIP(firstForwarded)) return firstForwarded;

  return null;
}

function createOpaqueKey(value, secret, label) {
  if (typeof value !== 'string' || !value) throw new TypeError('A non-empty rate-limit identity is required.');
  if (typeof secret !== 'string' || secret.length < 32) {
    throw new TypeError('A server-side rate-limit secret of at least 32 characters is required.');
  }
  return createHmac('sha256', secret).update(label + ':' + value).digest('hex');
}

export function createOrderTrackingClientKey(ip, secret) {
  if (!ip || !isIP(ip)) throw new TypeError('A valid client IP address is required.');
  return createOpaqueKey(ip, secret, 'ip');
}

export function createOrderTrackingTargetKey(orderId, secret) {
  if (typeof orderId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
    throw new TypeError('A valid order ID is required.');
  }
  return createOpaqueKey(orderId.toLowerCase(), secret, 'order');
}
