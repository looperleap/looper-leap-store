import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isValidIndianMobile } from '@/lib/india-only.mjs';

export const dynamic = 'force-dynamic';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request) {
  try {
    const body = await request.json();
    const orderId = typeof body.order_id === 'string' ? body.order_id.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';

    if (!UUID_PATTERN.test(orderId) || !isValidIndianMobile(phone)) {
      return NextResponse.json(
        { error: 'Enter a valid Order ID and registered 10-digit Indian mobile number.' },
        { status: 400 }
      );
    }

    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Order tracking is temporarily unavailable.' },
        { status: 503 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('orders')
      .select('id,status,tracking_number,created_at')
      .eq('id', orderId)
      .eq('phone', phone)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json(
        { error: 'Order not found. Please check your Order ID and phone number.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, order: data });
  } catch (error) {
    console.error('Order tracking error:', error);
    return NextResponse.json(
      { error: 'Unable to track order. Please try again.' },
      { status: 500 }
    );
  }
}
