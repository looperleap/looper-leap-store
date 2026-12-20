import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';
import { isValidReturnStatusTransition, parseRefundSettlement } from '@/lib/india-only.mjs';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';

export const dynamic = 'force-dynamic';

function missingRefundSchema(error) {
  return ['42703', 'PGRST204', 'PGRST200'].includes(error?.code) || /column .* does not exist|schema cache/i.test(error?.message || '');
}

export async function GET(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  let { data, error } = await supabaseAdmin.from('order_returns')
    .select('id,order_id,customer_phone,reason,status,refund_amount,refund_method,refund_reference,refund_note,refund_processed_at,created_at,updated_at')
    .order('created_at', { ascending: false }).limit(250);
  let refundFieldsAvailable = true;
  if (error && missingRefundSchema(error)) {
    refundFieldsAvailable = false;
    const fallback = await supabaseAdmin.from('order_returns')
      .select('id,order_id,customer_phone,reason,status,created_at')
      .order('created_at', { ascending: false }).limit(250);
    data = fallback.data;
    error = fallback.error;
  }
  if (error) return NextResponse.json({ error: 'Could not load return requests.' }, { status: 500 });
  return NextResponse.json({ returns: data || [], refund_fields_available: refundFieldsAvailable });
}

export async function PATCH(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  try {
    const parsedBody = await readJsonBodyLimited(request, 8 * 1024);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Return update is too large.' : 'Invalid return update.' }, { status: parsedBody.status });
    const body = parsedBody.data;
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
    let { data, error } = await supabaseAdmin.from('order_returns').update(update)
      .eq('id', id).eq('status', current.status)
      .select('id,order_id,status,refund_amount,refund_method,refund_reference,refund_processed_at').maybeSingle();
    if (error && missingRefundSchema(error)) {
      if (status === 'Refunded') {
        return NextResponse.json({ error: 'Refund settlement fields are not activated. Apply the reviewed returns migration before recording a refund.' }, { status: 503 });
      }
      const fallback = await supabaseAdmin.from('order_returns').update({ status })
        .eq('id', id).eq('status', current.status)
        .select('id,order_id,status').maybeSingle();
      data = fallback.data;
      error = fallback.error;
    }
    if (error?.code === '23505') {
      return NextResponse.json({ error: 'This refund settlement reference has already been recorded.' }, { status: 409 });
    }
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Return request changed concurrently. Refresh and try again.' }, { status: 409 });
    return NextResponse.json({ success: true, return_request: data });
  } catch (error) {
    console.error('Admin return update failed:', { code: error?.code || null });
    return NextResponse.json({ error: 'Could not update the return request.' }, { status: 500 });
  }
}
