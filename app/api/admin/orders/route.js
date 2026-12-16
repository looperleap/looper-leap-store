import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';
const STATUSES = ['Placed', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];

export async function GET(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('id, customer_name, email, phone, address, city, state, pincode, payment_method, total_amount, status, tracking_number, items, created_at')
    .order('created_at', { ascending: false })
    .limit(250);

  if (error) return NextResponse.json({ error: error.message || 'Could not load orders' }, { status: 500 });
  return NextResponse.json({ orders: data || [] });
}

export async function PATCH(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  try {
    const body = await request.json();
    const id = String(body.id || '').trim();
    const status = String(body.status || '').trim();
    const trackingNumber = body.tracking_number == null ? null : String(body.tracking_number).trim();

    if (!id || !STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Select a valid order and status.' }, { status: 400 });
    }

    const update = { status };
    if (status === 'Shipped' && trackingNumber) update.tracking_number = trackingNumber;

    const { data, error } = await supabaseAdmin
      .from('orders')
      .update(update)
      .eq('id', id)
      .select('id, status, tracking_number')
      .single();

    if (error) return NextResponse.json({ error: error.message || 'Could not update order' }, { status: 500 });
    return NextResponse.json({ success: true, order: data });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Order update failed' }, { status: 500 });
  }
}
