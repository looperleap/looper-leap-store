import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

async function getUser(request) {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token || !supabaseAdmin) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  return error ? null : data?.user || null;
}

export async function GET(request) {
  const user = await getUser(request);
  if (!user) return NextResponse.json({ error: 'Please sign in to view your orders.' }, { status: 401 });
  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('id, customer_name, total_amount, payment_method, status, tracking_number, carrier_name, tracking_url, estimated_delivery, shipped_at, delivered_at, items, created_at, address, city, state, pincode')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: 'Could not load your orders right now.' }, { status: 500 });
  return NextResponse.json({ orders: data || [] });
}

export async function POST(request) {
  const user = await getUser(request);
  if (!user) return NextResponse.json({ error: 'Please sign in to cancel an order.' }, { status: 401 });
  try {
    const body = await request.json();
    const orderId = String(body.order_id || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(orderId)) {
      return NextResponse.json({ error: 'Enter a valid order reference.' }, { status: 400 });
    }
    const { data, error } = await supabaseAdmin.rpc('cancel_order_and_restore_stock', {
      p_order_id: orderId,
      p_user_id: user.id
    });
    if (error) {
      const message = /cannot be cancelled|already cancelled/i.test(error.message || '')
        ? 'This order can no longer be cancelled.'
        : 'We could not cancel this order. Please contact customer support.';
      return NextResponse.json({ error: message }, { status: 409 });
    }
    return NextResponse.json({ success: true, order: data });
  } catch {
    return NextResponse.json({ error: 'We could not cancel this order. Please try again.' }, { status: 500 });
  }
}
