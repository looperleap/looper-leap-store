import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function GET(request, { params }) {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return NextResponse.json({ error: 'Sign in to view your invoice.' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Invoice service is unavailable.' }, { status: 503 });
  const { data: auth, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !auth.user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });
  const orderId = String(params?.id || '');
  if (!UUID.test(orderId)) return NextResponse.json({ error: 'Invalid order reference.' }, { status: 400 });
  const { data: order, error: orderError } = await supabaseAdmin.from('orders').select('id').eq('id', orderId).eq('user_id', auth.user.id).maybeSingle();
  if (orderError || !order) return NextResponse.json({ error: 'Invoice not found in your account.' }, { status: 404 });
  const { data, error } = await supabaseAdmin.from('invoices').select('invoice_number,invoice_data,created_at').eq('order_id', orderId).maybeSingle();
  if (error) return NextResponse.json({ error: 'GST invoice service is not ready.' }, { status: 503 });
  if (!data) return NextResponse.json({ error: 'Invoice has not been issued for this order yet.' }, { status: 404 });
  return NextResponse.json({ invoice: data });
}
