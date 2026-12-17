import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';
import { isValidReturnStatusTransition, parseRefundSettlement } from '@/lib/india-only.mjs';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  const { data, error } = await supabaseAdmin.from('order_returns')
    .select('id,order_id,customer_phone,reason,status,refund_amount,refund_method,refund_reference,refund_note,refund_processed_at,created_at,updated_at')
    .order('created_at', { ascending: false }).limit(250);
  if (error) return NextResponse.json({ error: 'Could not load return requests.' }, { status: 500 });
  return NextResponse.json({ returns: data || [] });
}

export async function PATCH(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  try {
    const body = await request.json();
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const status = typeof body.status === 'string' ? body.status.trim() : '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json({ error: 'Select a valid return request.' }, { status: 400 });
    }
    const { data: current, error: readError } = await supabaseAdmin.from('order_returns')
      .select('id,order_id,status').eq('id', id).maybeSingle();
    if (readError) throw readError;
    if (!current) return NextResponse.json({ error: 'Return request not found.' }, { status: 404 });
    if (!isValidReturnStatusTransition(current.status, status)) {
      return NextResponse.json({ error: 'Return cannot move from ' + current.status + ' to ' + status + '.' }, { status: 409 });
    }
    const update = { status, updated_at: new Date().toISOString() };
    if (status === 'Refunded' && current.status !== 'Refunded') {
      const { data: order, error: orderError } = await supabaseAdmin.from('orders')
        .select('total_amount,payment_method,payment_status').eq('id', current.order_id).maybeSingle();
      if (orderError) throw orderError;
      if (!order) return NextResponse.json({ error: 'Linked order not found.' }, { status: 404 });
      const settlement = parseRefundSettlement(body, order.total_amount);
      if (settlement.error) return NextResponse.json({ error: settlement.error }, { status: 400 });
      Object.assign(update, {
        refund_amount: settlement.refund_amount,
        refund_method: settlement.refund_method,
        refund_reference: settlement.refund_reference,
        refund_note: settlement.refund_note,
        refund_processed_at: new Date().toISOString()
      });
    }
    const { data, error } = await supabaseAdmin.from('order_returns').update(update)
      .eq('id', id).eq('status', current.status)
      .select('id,order_id,status,refund_amount,refund_method,refund_reference,refund_processed_at').maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Return request changed concurrently. Refresh and try again.' }, { status: 409 });
    return NextResponse.json({ success: true, return_request: data });
  } catch (error) {
    console.error('Admin return update failed:', error);
    return NextResponse.json({ error: 'Could not update the return request.' }, { status: 500 });
  }
}
