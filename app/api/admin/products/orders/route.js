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
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  }
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  }

  const { data, error } = await supabaseAdmin.from('orders')
    .select('id,customer_name,email,phone,total_amount,status,payment_method,payment_status,created_at,items')
    .order('created_at', { ascending: false })
    .limit(250);

  if (error) {
    return NextResponse.json({ error: 'Unable to load orders' }, { status: 500 });
  }
  return NextResponse.json({ orders: data || [] });
}

export async function PATCH(request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  }
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  }

  try {
    const body = await request.json();
    const id = String(body.id || '').trim();
    const status = String(body.status || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(id) || !STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Invalid order ID or status' }, { status: 400 });
    }

    const { data: current, error: readError } = await supabaseAdmin.from('orders')
      .select('id,status').eq('id', id).maybeSingle();
    if (readError || !current) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const oldStatus = current.status || 'Placed';
    if (oldStatus !== status && !(NEXT_STATUS[oldStatus] || []).includes(status)) {
      return NextResponse.json({ error: 'Invalid order status transition' }, { status: 409 });
    }

    if (status === 'Cancelled' && oldStatus !== 'Cancelled') {
      const { data, error } = await supabaseAdmin.rpc('cancel_order_and_restore_stock', {
        p_order_id: id,
        p_user_id: null
      });
      if (error) {
        return NextResponse.json({ error: 'Order cancellation is unavailable until the approved cancellation migration is applied.' }, { status: 409 });
      }
      return NextResponse.json({ success: true, order: data });
    }

    const { data, error } = await supabaseAdmin.from('orders')
      .update({ status }).eq('id', id).eq('status', oldStatus)
      .select('id,status,total_amount,payment_status').single();
    if (error) {
      return NextResponse.json({ error: 'Unable to update order' }, { status: 409 });
    }
    return NextResponse.json({ success: true, order: data });
  } catch {
    return NextResponse.json({ error: 'Unable to update order' }, { status: 500 });
  }
}
