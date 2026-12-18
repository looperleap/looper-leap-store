import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';

export const dynamic = 'force-dynamic';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request) {
  try {
    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) return NextResponse.json({ error: 'Sign in to cancel an order.' }, { status: 401 });
    if (!supabaseAdmin) return NextResponse.json({ error: 'Order cancellation is temporarily unavailable.' }, { status: 503 });
    const { data: auth, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !auth.user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });
    const parsedBody = await readJsonBodyLimited(request, 4096);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Request body is too large.' : 'Invalid JSON request.' }, { status: parsedBody.status });
    const body = parsedBody.data;
    const orderId = typeof body.order_id === 'string' ? body.order_id.trim() : '';
    if (!UUID_PATTERN.test(orderId)) return NextResponse.json({ error: 'Enter a valid order reference.' }, { status: 400 });

    const { data, error } = await supabaseAdmin.rpc('cancel_order_and_restore_stock', {
      p_order_id: orderId,
      p_user_id: auth.user.id,
    });
    if (error) {
      const missing = /function .*cancel_order_and_restore_stock.*(not found|schema cache)|could not find the function/i.test(error.message || '');
      return NextResponse.json({ error: missing ? 'Order cancellation is awaiting the reviewed database migration.' : 'This order cannot be cancelled. Refresh your order history and try again.' }, { status: missing ? 503 : 409 });
    }
    return NextResponse.json({ success: true, order: data });
  } catch {
    return NextResponse.json({ error: 'Could not cancel this order. Please try again.' }, { status: 500 });
  }
}
