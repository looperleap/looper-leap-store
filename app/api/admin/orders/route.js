import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';
import { isValidOrderStatusTransition, isValidIndianTrackingNumber } from '@/lib/india-only.mjs';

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

  if (error) {
    console.error('Admin orders GET error:', error);
    return NextResponse.json({ error: 'Could not load orders.' }, { status: 500 });
  }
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

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) || !STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Select a valid order and status.' }, { status: 400 });
    }

    // Cancellation must use the dedicated stock-restoration workflow. A direct admin status edit
    // could otherwise bypass online-refund safeguards and leave inventory inconsistent.
    if (status === 'Cancelled') {
      return NextResponse.json({ error: 'Direct admin cancellation is disabled. Use the approved cancellation and refund-settlement workflow.' }, { status: 409 });
    }

    const { data: current, error: readError } = await supabaseAdmin
      .from('orders')
      .select('id,status,tracking_number')
      .eq('id', id)
      .maybeSingle();
    if (readError) return NextResponse.json({ error: 'Could not verify current order status.' }, { status: 500 });
    if (!current) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    if (!isValidOrderStatusTransition(current.status || 'Placed', status)) {
      return NextResponse.json({ error: `Order cannot move from ${current.status || 'Placed'} to ${status}.` }, { status: 409 });
    }

    const update = { status };
    if (status === 'Shipped') {
      const reference = trackingNumber || current.tracking_number || '';
      if (!isValidIndianTrackingNumber(reference)) {
        return NextResponse.json({ error: 'Enter a valid carrier tracking / AWB reference before marking this order Shipped.' }, { status: 400 });
      }
      update.tracking_number = reference;
    }

    const { data, error } = await supabaseAdmin
      .from('orders')
      .update(update)
      .eq('id', id)
      .eq('status', current.status)
      .select('id, status, tracking_number')
      .maybeSingle();

    if (error) return NextResponse.json({ error: 'Could not update order.' }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'Order status changed concurrently. Refresh and try again.' }, { status: 409 });
    return NextResponse.json({ success: true, order: data });
  } catch (error) {
    console.error('Admin order update error:', error);
    return NextResponse.json({ error: 'Order update failed.' }, { status: 500 });
  }
}
