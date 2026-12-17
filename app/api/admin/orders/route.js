import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';
const STATUSES = ['Placed', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
const NEXT_STATUS = {
  Placed: ['Confirmed'],
  Confirmed: ['Processing'],
  Processing: ['Packed'],
  Packed: ['Shipped'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: []
};

export async function GET(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  const { data, error } = await supabaseAdmin.from('orders')
    .select('id, user_id, customer_name, email, phone, address, city, state, pincode, payment_method, total_amount, status, tracking_number, items, created_at')
    .order('created_at', { ascending: false })
    .limit(250);
  if (error) return NextResponse.json({ error: 'Could not load orders from the current store database.' }, { status: 500 });

  // Payment and courier metadata are intentionally omitted until those integrations are configured.
  return NextResponse.json({
    orders: (data || []).map(order => ({ ...order, payment_status: null, payment_provider: null, gateway_order_id: null, gateway_payment_id: null }))
  }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}

export async function PATCH(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  try {
    const body = await request.json();
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const status = typeof body.status === 'string' ? body.status.trim() : '';
    const trackingNumber = typeof body.tracking_number === 'string' ? body.tracking_number.trim() : undefined;
    if (!/^[0-9a-f-]{36}$/i.test(id) || !STATUSES.includes(status) || (trackingNumber !== undefined && trackingNumber.length > 100)) {
      return NextResponse.json({ error: 'Choose a valid order status. Shipping statuses will be enabled after courier setup.' }, { status: 400 });
    }

    const { data: current, error: readError } = await supabaseAdmin.from('orders')
      .select('id, status')
      .eq('id', id)
      .maybeSingle();
    if (readError || !current) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });

    const oldStatus = current.status || 'Placed';
    if (status === 'Shipped' && !((oldStatus === 'Packed' && trackingNumber) || (oldStatus === 'Shipped' && current.tracking_number))) {
      return NextResponse.json({ error: 'Add a courier tracking number before marking this order as shipped.' }, { status: 400 });
    }
    if (oldStatus !== status && !(NEXT_STATUS[oldStatus] || []).includes(status)) {
      return NextResponse.json({ error: 'This order status transition is not allowed.' }, { status: 409 });
    }

    const { data, error } = await supabaseAdmin.from('orders')
      .update({ status, ...(trackingNumber !== undefined ? { tracking_number: trackingNumber || null } : {}) })
      .eq('id', id)
      .eq('status', oldStatus)
      .select('id, status, total_amount')
      .single();
    if (error) return NextResponse.json({ error: 'Could not update order status.' }, { status: 409 });
    return NextResponse.json({ success: true, order: data });
  } catch {
    return NextResponse.json({ error: 'Order update failed. Please try again.' }, { status: 500 });
  }
}
