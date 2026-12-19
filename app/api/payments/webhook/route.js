import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { verifyRazorpayHmac, normalizeRazorpayWebhookEvent } from '@/lib/razorpay.mjs';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';
export const dynamic = 'force-dynamic';
export async function POST(request) {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = request.headers.get('x-razorpay-signature') || '';
    const eventId = request.headers.get('x-razorpay-event-id') || '';
    const parsedBody = await readJsonBodyLimited(request, 256 * 1024);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Webhook payload is too large.' : 'Invalid webhook payload.' }, { status: parsedBody.status });
    const rawBody = parsedBody.text;
    if (!secret || !verifyRazorpayHmac(rawBody, signature, secret)) return NextResponse.json({ error: 'Invalid webhook configuration or signature.' }, { status: 400 });
    if (!eventId || eventId.length > 128) return NextResponse.json({ error: 'Missing Razorpay webhook event ID.' }, { status: 400 });
    if (!supabaseAdmin) return NextResponse.json({ error: 'Payment storage is unavailable.' }, { status: 503 });
    const event = parsedBody.data;
    const normalized = normalizeRazorpayWebhookEvent({ ...event, event_id: eventId });
    if (normalized.error) return NextResponse.json({ error: normalized.error }, { status: 400 });
    const { data, error } = await supabaseAdmin.rpc('process_razorpay_webhook', {
      p_event_id: normalized.event_id, p_event_type: normalized.event_type, p_payload: event,
    });
    if (error) {
      console.error('Razorpay webhook processing failed:', error);
      return NextResponse.json({ error: 'Webhook processing failed and can be retried.' }, { status: 500 });
    }
    return NextResponse.json({ received: true, duplicate: Boolean(data?.duplicate), result: data?.result || 'processed' });
  } catch {
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 });
  }
}
