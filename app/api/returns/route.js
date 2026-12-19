import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';
import { parseReturnRequest } from '@/lib/india-only.mjs';

export const dynamic = 'force-dynamic';

function missingRefundSchema(error) {
  return ['42703', 'PGRST204', 'PGRST200'].includes(error?.code) || /column .* does not exist|schema cache/i.test(error?.message || '');
}

export async function GET(request) {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return NextResponse.json({ error: 'Sign in to view return requests.' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Returns are temporarily unavailable.' }, { status: 503 });
  const { data: auth, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !auth.user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });
  const { data: orders, error: orderError } = await supabaseAdmin.from('orders').select('id').eq('user_id', auth.user.id);
  if (orderError) return NextResponse.json({ error: 'Could not load your return requests.' }, { status: 500 });
  const ids = (orders || []).map(order => order.id);
  if (!ids.length) return NextResponse.json({ returns: [] });
  let { data, error } = await supabaseAdmin.from('order_returns')
    .select('id,order_id,reason,status,refund_amount,refund_method,refund_reference,refund_processed_at,created_at,updated_at')
    .in('order_id', ids).order('created_at', { ascending: false });
  let refundFieldsAvailable = true;
  if (error && missingRefundSchema(error)) {
    refundFieldsAvailable = false;
    const fallback = await supabaseAdmin.from('order_returns')
      .select('id,order_id,reason,status,created_at')
      .in('order_id', ids).order('created_at', { ascending: false });
    data = fallback.data;
    error = fallback.error;
  }
  if (error) return NextResponse.json({ error: 'Could not load your return requests.' }, { status: 500 });
  return NextResponse.json({ returns: data || [], refund_fields_available: refundFieldsAvailable });
}

export async function POST(request) {
  try {
    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) return NextResponse.json({ error: 'Sign in to request a return.' }, { status: 401 });
    if (!supabaseAdmin) return NextResponse.json({ error: 'Returns are temporarily unavailable.' }, { status: 503 });

    const { data: auth, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !auth.user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });

    const parsedBody = await readJsonBodyLimited(request, 8192);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Return request is too large.' : 'Invalid JSON request.' }, { status: parsedBody.status });
    const input = parseReturnRequest(parsedBody.data);
    if (input.error) return NextResponse.json({ error: input.error }, { status: 400 });

    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .select('id,user_id,phone,status')
      .eq('id', input.orderId)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order || order.user_id !== auth.user.id) {
      return NextResponse.json({ error: 'Order not found in your account.' }, { status: 404 });
    }
    if (order.status !== 'Delivered') {
      return NextResponse.json({ error: 'A return can be requested after the order is marked Delivered.' }, { status: 409 });
    }

    const { data: existing, error: existingError } = await supabaseAdmin
      .from('order_returns')
      .select('id,status')
      .eq('order_id', input.orderId)
      .limit(1)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing) return NextResponse.json({ error: 'A return request already exists for this order.', return_request: existing }, { status: 409 });

    const { data, error } = await supabaseAdmin
      .from('order_returns')
      .insert({ order_id: input.orderId, customer_phone: order.phone, reason: input.reason, status: 'Requested' })
      .select('id,order_id,reason,status,created_at')
      .single();
    if (error) {
      if (error.code === '23505') return NextResponse.json({ error: 'A return request already exists for this order.' }, { status: 409 });
      throw error;
    }

    return NextResponse.json({ success: true, return_request: data }, { status: 201 });
  } catch (error) {
    console.error('Return request error:', error);
    return NextResponse.json({ error: 'Could not submit your return request. Please try again.' }, { status: 500 });
  }
}
