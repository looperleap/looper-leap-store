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

function cleanText(value, max = 160) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function safeTrackingUrl(value) {
  const raw = cleanText(value, 1000);
  if (!raw) return '';
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function GET(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('id, user_id, customer_name, email, phone, address, city, state, pincode, payment_method, payment_status, payment_provider, gateway_order_id, gateway_payment_id, total_amount, status, tracking_number, carrier_name, tracking_url, estimated_delivery, shipped_at, delivered_at, items, created_at')
    .order('created_at', { ascending: false })
    .limit(250);

  if (error) return NextResponse.json({ error: 'Could not load orders right now. Apply the Project 7 shipping migration if shipping fields are missing.' }, { status: 500 });
  return NextResponse.json({ orders: data || [] });
}

export async function PATCH(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  try {
    const body = await request.json();
    const id = cleanText(body.id, 64);
    const status = cleanText(body.status, 30);
    const trackingNumber = cleanText(body.tracking_number, 120);
    const carrierName = cleanText(body.carrier_name, 100);
    const trackingUrl = safeTrackingUrl(body.tracking_url);
    const estimatedDelivery = cleanText(body.estimated_delivery, 10);

    if (!/^[0-9a-f-]{36}$/i.test(id) || !STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Select a valid order and status.' }, { status: 400 });
    }
    if (trackingUrl === null) return NextResponse.json({ error: 'Tracking link must be a valid HTTPS URL.' }, { status: 400 });
    if (estimatedDelivery && !/^\d{4}-\d{2}-\d{2}$/.test(estimatedDelivery)) {
      return NextResponse.json({ error: 'Estimated delivery must be a valid date.' }, { status: 400 });
    }
    if (status === 'Shipped' && !trackingNumber) {
      return NextResponse.json({ error: 'Enter the courier tracking reference before marking an order as shipped.' }, { status: 400 });
    }
    if (status === 'Shipped' && !carrierName) {
      return NextResponse.json({ error: 'Enter the courier name before marking an order as shipped.' }, { status: 400 });
    }

    const { data: current, error: readError } = await supabaseAdmin
      .from('orders')
      .select('id, status, shipped_at, delivered_at')
      .eq('id', id)
      .maybeSingle();
    if (readError || !current) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });

    const oldStatus = current.status || 'Placed';
    const isTransition = oldStatus !== status;
    if (isTransition && !(NEXT_STATUS[oldStatus] || []).includes(status)) {
      return NextResponse.json({ error: `Order cannot move from ${oldStatus} to ${status}.` }, { status: 409 });
    }

    if (status === 'Cancelled' && isTransition) {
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

    const update = {
      status,
      tracking_number: trackingNumber || null,
      carrier_name: carrierName || null,
      tracking_url: trackingUrl || null,
      estimated_delivery: estimatedDelivery || null
    };
    if (status === 'Shipped' && !current.shipped_at) update.shipped_at = new Date().toISOString();
    if (status === 'Delivered' && !current.delivered_at) update.delivered_at = new Date().toISOString();

    const { data, error } = await supabaseAdmin
      .from('orders')
      .update(update)
      .eq('id', id)
      .eq('status', oldStatus)
      .select('id, status, tracking_number, carrier_name, tracking_url, estimated_delivery, shipped_at, delivered_at')
      .single();

    if (error) return NextResponse.json({ error: 'Could not update shipping details. Apply the Project 7 shipping migration, refresh and try again.' }, { status: 409 });
    return NextResponse.json({ success: true, order: data });
  } catch {
    return NextResponse.json({ error: 'Order or shipping update failed. Please try again.' }, { status: 500 });
  }
}
