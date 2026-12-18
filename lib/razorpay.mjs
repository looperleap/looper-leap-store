import { createHmac, timingSafeEqual } from 'node:crypto';
export function verifyRazorpayHmac(message, signature, secret) {
  if (typeof message !== 'string' || typeof secret !== 'string' || !secret || typeof signature !== 'string' || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac('sha256', secret).update(message).digest();
  const supplied = Buffer.from(signature, 'hex');
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}
export function verifyRazorpayPaymentSignature(orderId, paymentId, signature, secret) {
  if (typeof orderId !== 'string' || !orderId || typeof paymentId !== 'string' || !paymentId) return false;
  return verifyRazorpayHmac(orderId + '|' + paymentId, signature, secret);
}
export function normalizeRazorpayCapturedPayment(payment, expectedOrderId, expectedAmountPaise) {
  if (!payment || payment.order_id !== expectedOrderId) return { error: 'Payment belongs to a different gateway order.' };
  if (payment.status !== 'captured') return { error: 'Payment has not been captured.' };
  if (payment.currency !== 'INR') return { error: 'Only INR payments are supported.' };
  if (!Number.isSafeInteger(payment.amount) || payment.amount !== expectedAmountPaise) return { error: 'Captured payment amount does not match the reservation.' };
  if (typeof payment.id !== 'string' || !/^pay_[A-Za-z0-9]+$/.test(payment.id)) return { error: 'Gateway payment reference is invalid.' };
  return { payment_id: payment.id, order_id: payment.order_id, amount: payment.amount, currency: payment.currency };
}
export function normalizeRazorpayWebhookEvent(event) {
  const eventId = typeof event?.event_id === 'string' ? event.event_id.trim() : '';
  const eventType = typeof event?.event === 'string' ? event.event.trim() : '';
  const payment = event?.payload?.payment?.entity || null;
  if (!eventId || eventId.length > 128) return { error: 'A valid Razorpay webhook event ID is required.' };
  if (!eventType || eventType.length > 100) return { error: 'Razorpay webhook event type is invalid.' };
  if (['payment.captured', 'payment.failed'].includes(eventType)) {
    if (!payment || typeof payment.order_id !== 'string' || typeof payment.id !== 'string') return { error: 'Razorpay payment event payload is incomplete.' };
    const minimumAmount = eventType === 'payment.captured' ? 100 : 0;
    if (payment.currency !== 'INR' || !Number.isSafeInteger(payment.amount) || payment.amount < minimumAmount) return { error: 'Only INR payments with a valid amount are supported for Razorpay payment events.' };
  }
  return { event_id: eventId, event_type: eventType, payment };
}
