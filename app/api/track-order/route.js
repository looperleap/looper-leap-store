import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isValidIndianMobile } from '@/lib/india-only.mjs';
import {
  createOrderTrackingClientKey,
  createOrderTrackingTargetKey,
  getOrderTrackingClientIp
} from '@/lib/order-tracking-rate-limit.mjs';

export const dynamic = 'force-dynamic';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const NO_STORE = { 'Cache-Control': 'no-store, max-age=0' };

export async function POST(request) {
  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: 'Order tracking is temporarily unavailable.' },
      { status: 503, headers: NO_STORE }
    );
  }

  // Trust only the edge-provided client IP headers. The database RPC is atomic
  // across serverless instances; no in-memory limiter is used as a false guarantee.
  const clientIp = getOrderTrackingClientIp(request.headers);
  const rateLimitSecret = process.env.ORDER_TRACKING_RATE_LIMIT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!clientIp || !rateLimitSecret) {
    return NextResponse.json(
      { error: 'Order tracking is temporarily unavailable.' },
      { status: 503, headers: NO_STORE }
    );
  }

  let clientKey;
  try {
    clientKey = createOrderTrackingClientKey(clientIp, rateLimitSecret);
  } catch (error) {
    console.error('Order tracking rate-limit identity error:', error);
    return NextResponse.json(
      { error: 'Order tracking is temporarily unavailable.' },
      { status: 503, headers: NO_STORE }
    );
  }

  const { data: limit, error: limitError } = await supabaseAdmin.rpc(
    'consume_order_tracking_rate_limit',
    { p_key_hash: clientKey, p_limit: 10 }
  );
  if (limitError || !limit || typeof limit.allowed !== 'boolean') {
    console.error('Order tracking rate-limit service error:', limitError || 'Invalid RPC response');
    return NextResponse.json(
      { error: 'Order tracking is temporarily unavailable.' },
      { status: 503, headers: NO_STORE }
    );
  }
  if (!limit.allowed) {
    const retryAfter = Math.max(1, Number(limit.retry_after) || 1);
    return NextResponse.json(
      { error: 'Too many tracking attempts. Please try again later.' },
      {
        status: 429,
        headers: { ...NO_STORE, 'Retry-After': String(retryAfter), 'X-RateLimit-Limit': '10', 'X-RateLimit-Remaining': '0' }
      }
    );
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > 2048) {
    return NextResponse.json({ error: 'Request is too large.' }, { status: 413, headers: NO_STORE });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400, headers: NO_STORE });
  }

  const orderId = typeof body?.order_id === 'string' ? body.order_id.trim() : '';
  const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
  if (!UUID_PATTERN.test(orderId) || !isValidIndianMobile(phone)) {
    return NextResponse.json(
      { error: 'Enter a valid Order ID and registered 10-digit Indian mobile number.' },
      { status: 400, headers: NO_STORE }
    );
  }

  // Also limit attempts against a specific order ID, so rotating client IPs
  // cannot brute-force the registered phone number for one known order.
  const targetKey = createOrderTrackingTargetKey(orderId, rateLimitSecret);
  const { data: targetLimit, error: targetLimitError } = await supabaseAdmin.rpc(
    'consume_order_tracking_rate_limit',
    { p_key_hash: targetKey, p_limit: 5 }
  );
  if (targetLimitError || !targetLimit || typeof targetLimit.allowed !== 'boolean') {
    console.error('Order tracking target rate-limit error:', targetLimitError || 'Invalid RPC response');
    return NextResponse.json(
      { error: 'Order tracking is temporarily unavailable.' },
      { status: 503, headers: NO_STORE }
    );
  }
  if (!targetLimit.allowed) {
    const retryAfter = Math.max(1, Number(targetLimit.retry_after) || 1);
    return NextResponse.json(
      { error: 'Too many attempts for this order. Please try again later.' },
      { status: 429, headers: { ...NO_STORE, 'Retry-After': String(retryAfter) } }
    );
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('orders')
      .select('id,status,tracking_number,created_at')
      .eq('id', orderId)
      .eq('phone', phone)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json(
        { error: 'Order details could not be verified.' },
        { status: 404, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      { success: true, order: data },
      {
        headers: {
          ...NO_STORE,
          'X-RateLimit-Limit': '10',
          'X-RateLimit-Remaining': String(Math.max(0, Number(limit.remaining) || 0))
        }
      }
    );
  } catch (error) {
    console.error('Order tracking lookup error:', error);
    return NextResponse.json(
      { error: 'Unable to track order. Please try again.' },
      { status: 500, headers: NO_STORE }
    );
  }
}
