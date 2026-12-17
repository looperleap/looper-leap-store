import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

const STATUSES = ['Placed', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
const NEXT_STATUS = {
  Placed: ['Confirmed', 'Cancelled'],
  Confirmed: ['Processing', 'Cancelled'],
  Processing: ['Packed'],
  Packed: ['Shipped'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: []
};

export async function GET(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('id, user_id, customer_name, email, phone, address, city, state, pincode, payment_method, payment_status, payment_provider, gateway_order_id, gateway_payment_id, total_amount, status, tracking_number, items, created_at')
    .order('created_at', { ascending: false })
    .limit(250);

  if (error) return NextResponse.json({ error: 'Could not load orders right now.' }, { status: 500 });
  return NextResponse.json({ orders: data || [] });
}

export async function PATCH(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  try {
    const body = await request.json();
    const id = String(body.id || '').trim();
    const status = String(body.status || '').trim();
    const trackingNumber = body.tracking_number == null ? '' : String(body.tracking_number).trim();

    if (!/^[0-9a-f-]{36}$/i.test(id) || !STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Select a valid order and status.' }, { status: 400 });
    }

    const { data: current, error: readError } = await supabaseAdmin
      .from('orders')
      .select('id, status')
      .eq('id', id)
      .maybeSingle();

    if (readError || !current) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    const oldStatus = current.status || 'Placed';
    if (oldStatus === status) {
      if (status === 'Shipped' && trackingNumber) {
        const { data, error } = await supabaseAdmin
          .from('orders')
          .update({ tracking_number: trackingNumber })
          .eq('id', id)
          .eq('status', 'Shipped')
          .select('id, status, tracking_number')
          .single();
        if (error) return NextResponse.json({ error: 'Could not update the tracking reference.' }, { status: 409 });
        return NextResponse.json({ success: true, order: data });
      }
      return NextResponse.json({ success: true, order: current });
    }
    if (!(NEXT_STATUS[oldStatus] || []).includes(status)) {
      return NextResponse.json({ error: `Order cannot move from ${oldStatus} to ${status}.` }, { status: 409 });
    }

    if (status === 'Cancelled') {
      const { data, error } = await supabaseAdmin.rpc('cancel_order_and_restore_stock', {
        p_order_id: id,
        p_user_id: null
      });
      if (error) {
        const cannotCancel = /cannot be cancelled|already cancelled/i.test(error.message || '');
        return NextResponse.json({ error: cannotCancel ? 'This order can no longer be cancelled.' : 'Cancellation and stock restoration are not available yet. Apply the Project 4 database migration first.' }, { status: 409 });
      }
      return NextResponse.json({ success: true, order: data });
    }

    const update = { status };
    if (status === 'Shipped') {
      if (!trackingNumber) return NextResponse.json({ error: 'Enter the courier tracking reference before marking an order as shipped.' }, { status: 400 });
      update.tracking_number = trackingNumber;
    }

    const { data, error } = await supabaseAdmin
      .from('orders')
      .update(update)
      .eq('id', id)
      .eq('status', oldStatus)
      .select('id, status, tracking_number')
      .single();

    if (error) return NextResponse.json({ error: 'Could not update this order. Refresh and try again.' }, { status: 409 });
    return NextResponse.json({ success: true, order: data });
  } catch {
    return NextResponse.json({ error: 'Order update failed. Please try again.' }, { status: 500 });
  }
}
