import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return NextResponse.json({ error: 'Sign in to view your orders.' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Order history is temporarily unavailable.' }, { status: 503 });

  const { data: auth, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !auth.user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });

  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('id,status,total_amount,payment_method,payment_status,tracking_number,items,created_at')
    .eq('user_id', auth.user.id)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: 'Could not load your order history.' }, { status: 500 });
  const orderRows = data || [];
  let invoiceOrderIds = new Set();
  if (orderRows.length) {
    const invoiceResult = await supabaseAdmin.from('invoices').select('order_id').in('order_id', orderRows.map(order => order.id));
    if (!invoiceResult.error) invoiceOrderIds = new Set((invoiceResult.data || []).map(invoice => invoice.order_id));
  }
  return NextResponse.json({ orders: orderRows.map(order => ({ ...order, invoice_available: invoiceOrderIds.has(order.id) })) });
}
