import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = request.headers.get('x-razorpay-signature') || '';
    if (!secret || !/^[a-f0-9]{64}$/i.test(signature)) {
      return NextResponse.json({ error: 'Invalid webhook configuration or signature.' }, { status: 400 });
    }
    const rawBody = await request.text();
    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    const expectedBuffer = Buffer.from(expected, 'hex');
    const suppliedBuffer = Buffer.from(signature, 'hex');
    if (expectedBuffer.length !== suppliedBuffer.length || !timingSafeEqual(expectedBuffer, suppliedBuffer)) {
      return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 });
    }
    if (!supabaseAdmin) return NextResponse.json({ error: 'Database is unavailable.' }, { status: 503 });

    const event = JSON.parse(rawBody);
    const payment = event.payload?.payment?.entity;
    const gatewayOrderId = payment?.order_id;
    if (!gatewayOrderId) return NextResponse.json({ received: true });

    if (event.event === 'payment.captured') {
      const { error } = await supabaseAdmin.from('orders')
        .update({ payment_status: 'Paid', gateway_payment_id: payment.id })
        .eq('gateway_order_id', gatewayOrderId);
      if (error) return NextResponse.json({ error: 'Could not record payment event.' }, { status: 500 });
    } else if (event.event === 'payment.failed') {
      const { error } = await supabaseAdmin.from('orders')
        .update({ payment_status: 'Failed' })
        .eq('gateway_order_id', gatewayOrderId)
        .neq('payment_status', 'Paid');
      if (error) return NextResponse.json({ error: 'Could not record payment event.' }, { status: 500 });
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 });
  }
}
