import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { parseReturnRequest } from '@/lib/india-only.mjs';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) return NextResponse.json({ error: 'Sign in to request a return.' }, { status: 401 });
    if (!supabaseAdmin) return NextResponse.json({ error: 'Returns are temporarily unavailable.' }, { status: 503 });

    const { data: auth, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !auth.user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });

    const input = parseReturnRequest(await request.json());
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
    if (error) throw error;

    return NextResponse.json({ success: true, return_request: data }, { status: 201 });
  } catch (error) {
    console.error('Return request error:', error);
    return NextResponse.json({ error: 'Could not submit your return request. Please try again.' }, { status: 500 });
  }
}
