import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request) {
try {
const body = await request.json();

const orderId = body.order_id?.trim();
const phone = body.phone?.trim();

if (!orderId || !phone) {
  return NextResponse.json(
    { error: 'Please enter Order ID and phone number.' },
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
  .select('id, customer_name, phone, total_amount, payment_method, status, tracking_number, created_at')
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

return NextResponse.json({
  success: true,
  order: data
});

} catch (error) {
console.error('Order tracking error:', error);

return NextResponse.json(
  { error: 'Unable to track order. Please try again.' },
  { status: 500 }
);

}
}
