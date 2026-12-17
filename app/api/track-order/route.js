import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { enforceRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const limit = await enforceRateLimit(request, 'public-order-tracking', 8, 300);
    if (limit.unavailable) return NextResponse.json({ error: 'Order tracking is temporarily unavailable.' }, { status: 503 });
    if (!limit.allowed) return NextResponse.json({ error: 'Too many tracking attempts. Please wait and try again.' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } });

    const body = await request.json();
    const orderId = typeof body.order_id === 'string' ? body.order_id.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    if (!orderId || !phone || orderId.length > 64 || !/^[0-9+() -]{8,20}$/.test(phone)) {
      return NextResponse.json({ error: 'Please enter a valid Order ID and phone number.' }, { status: 400 });
    }
    if (!supabaseAdmin) return NextResponse.json({ error: 'Order tracking is temporarily unavailable.' }, { status: 503 });

    const { data, error } = await supabaseAdmin.from('orders')
      .select('id,customer_name,phone,total_amount,payment_method,payment_status,status,tracking_number,carrier_name,tracking_url,estimated_delivery,shipped_at,delivered_at,created_at')
      .eq('id', orderId)
      .eq('phone', phone)
      .maybeSingle();

    if (error) return NextResponse.json({ error: 'Unable to track order. Please try again.' }, { status: 503 });
    if (!data) return NextResponse.json({ error: 'Order not found. Please check your Order ID and phone number.' }, { status: 404 });

    // Return only customer-safe shipment data; never expose the delivery address or email.
    return NextResponse.json({ success: true, order: data }, {
      headers: { 'Cache-Control': 'no-store, max-age=0', 'Vary': 'Cookie' }
    });
  } catch {
    return NextResponse.json({ error: 'Unable to track order. Please try again.' }, { status: 500 });
  }
}
