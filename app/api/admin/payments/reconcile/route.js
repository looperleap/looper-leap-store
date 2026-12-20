import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';
import { isAdminRequest } from '@/lib/admin-auth';
export const dynamic = 'force-dynamic';
export async function POST(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  const keyId = process.env.RAZORPAY_KEY_ID, keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret || !supabaseAdmin) return NextResponse.json({ error: 'Payment reconciliation is unavailable.' }, { status: 503 });
  try {
    const parsedBody = await readJsonBodyLimited(request, 4096);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Request body is too large.' : 'Invalid JSON request.' }, { status: parsedBody.status });
    const body = parsedBody.data;
    const gatewayOrderId = typeof body.gateway_order_id === 'string' ? body.gateway_order_id.trim() : '';
    if (!/^order_[A-Za-z0-9]+$/.test(gatewayOrderId)) return NextResponse.json({ error: 'Enter a valid Razorpay order reference.' }, { status: 400 });
    const { data: intent, error: intentError } = await supabaseAdmin.from('payment_intents')
      .select('gateway_order_id,total_amount,status,order_id').eq('gateway_order_id', gatewayOrderId).maybeSingle();
    if (intentError) throw intentError;
    if (!intent) return NextResponse.json({ error: 'Payment reservation not found.' }, { status: 404 });
    if (intent.status === 'Paid' && intent.order_id) return NextResponse.json({ success: true, already_reconciled: true, order_id: intent.order_id });
    const auth = 'Basic ' + Buffer.from(keyId + ':' + keySecret).toString('base64');
    const response = await fetch('https://api.razorpay.com/v1/orders/' + encodeURIComponent(gatewayOrderId) + '/payments', { headers: { Authorization: auth }, cache: 'no-store' });
    if (!response.ok) return NextResponse.json({ error: 'Razorpay could not return payment attempts for this order.' }, { status: 502 });
    const result = await response.json();
    const captured = (result.items || []).find(payment => payment.status === 'captured' && payment.order_id === gatewayOrderId && payment.currency === 'INR' && payment.amount === Math.round(Number(intent.total_amount) * 100));
    if (!captured) return NextResponse.json({ success: false, reconciled: false, message: 'No matching captured INR payment was found. No order or stock change was made.' });
    if (intent.status !== 'Reserved') return NextResponse.json({ error: 'Reservation is no longer active. Support must reconcile the captured payment and inventory manually; no automatic order will be created.', payment_id: captured.id }, { status: 409 });
    const { data: order, error } = await supabaseAdmin.rpc('complete_payment_intent_safe', { p_gateway_order_id: gatewayOrderId, p_gateway_payment_id: captured.id, p_amount_paise: captured.amount });
    if (error) return NextResponse.json({ error: 'Captured payment could not be reconciled automatically. Escalate to support.', payment_id: captured.id }, { status: 409 });
    return NextResponse.json({ success: true, reconciled: true, order });
  } catch (error) {
    console.error('Razorpay reconciliation failed:', { code: error?.code || null });
    return NextResponse.json({ error: 'Payment reconciliation failed.' }, { status: 500 });
  }
}
