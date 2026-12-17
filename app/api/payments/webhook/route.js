import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = request.headers.get('x-razorpay-signature') || '';
    if (!secret || !/^[a-f0-9]{64}$/i.test(signature)) return NextResponse.json({ error: 'Invalid webhook configuration or signature.' }, { status: 400 });
    const rawBody = await request.text();
    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(expected,'hex'), b = Buffer.from(signature,'hex');
    if (a.length !== b.length || !timingSafeEqual(a,b)) return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 });
    if (!supabaseAdmin) return NextResponse.json({ error: 'Payment storage is unavailable.' }, { status: 503 });
    const event = JSON.parse(rawBody), payment = event.payload?.payment?.entity;
    if (event.event === 'payment.captured' && payment?.order_id && payment?.id && payment.currency === 'INR') {
      const { error } = await supabaseAdmin.rpc('complete_payment_intent', {
        p_gateway_order_id: payment.order_id, p_gateway_payment_id: payment.id, p_amount_paise: payment.amount,
      });
      if (error) return NextResponse.json({ error: 'Captured payment needs retryable order reconciliation.' }, { status: 500 });
    }
    // Failed attempts retain the reservation until its 15-minute expiry, allowing retry.
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 });
  }
}
