import { NextResponse } from 'next/server';
import { verifyRazorpayPaymentSignature, normalizeRazorpayCapturedPayment } from '@/lib/razorpay.mjs';
import { supabaseAdmin } from '@/lib/supabase';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';

export const dynamic = 'force-dynamic';
const text = value => typeof value === 'string' ? value.trim() : '';

export async function POST(request) {
  try {
    const secret = process.env.RAZORPAY_KEY_SECRET, keyId = process.env.RAZORPAY_KEY_ID;
    if (!secret || !keyId || !supabaseAdmin) return NextResponse.json({ error: 'Payment verification is unavailable.' }, { status: 503 });
    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) return NextResponse.json({ error: 'Sign in to verify your payment.' }, { status: 401 });
    const { data: auth, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !auth.user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });
    const parsedBody = await readJsonBodyLimited(request, 4096);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Request body is too large.' : 'Invalid JSON request.' }, { status: parsedBody.status });
    const body = parsedBody.data;
    const gatewayOrderId = text(body.razorpay_order_id), paymentId = text(body.razorpay_payment_id), signature = text(body.razorpay_signature);
    if (!gatewayOrderId || !paymentId || !/^[a-f0-9]{64}$/i.test(signature)) return NextResponse.json({ error: 'Payment verification details are incomplete.' }, { status: 400 });
    if (!verifyRazorpayPaymentSignature(gatewayOrderId, paymentId, signature, secret)) return NextResponse.json({ error: 'Payment signature could not be verified.' }, { status: 400 });
    const { data: intent, error: intentError } = await supabaseAdmin.from('payment_intents')
      .select('id,user_id,total_amount,status').eq('gateway_order_id',gatewayOrderId).eq('user_id',auth.user.id).maybeSingle();
    if (intentError || !intent) return NextResponse.json({ error: 'Payment reservation not found for this account.' }, { status: 404 });
    const gatewayAuth = 'Basic ' + Buffer.from(keyId + ':' + secret).toString('base64');
    const [orderResponse,paymentResponse] = await Promise.all([
      fetch('https://api.razorpay.com/v1/orders/' + encodeURIComponent(gatewayOrderId), { headers:{Authorization:gatewayAuth},cache:'no-store' }),
      fetch('https://api.razorpay.com/v1/payments/' + encodeURIComponent(paymentId), { headers:{Authorization:gatewayAuth},cache:'no-store' }),
    ]);
    if (!orderResponse.ok || !paymentResponse.ok) return NextResponse.json({ error: 'Could not confirm payment with the gateway.' }, { status: 502 });
    const gatewayOrder = await orderResponse.json(), payment = await paymentResponse.json();
    const captured = normalizeRazorpayCapturedPayment(payment, gatewayOrderId, Math.round(Number(intent.total_amount) * 100));
    if (captured.error || gatewayOrder.amount !== captured.amount || gatewayOrder.currency !== 'INR' || gatewayOrder.status !== 'paid') {
      return NextResponse.json({ error: 'Captured payment does not match this order. Contact support with payment ID: ' + paymentId }, { status: 409 });
    }
    const { data, error } = await supabaseAdmin.rpc('complete_payment_intent_safe', { p_gateway_order_id: gatewayOrderId, p_gateway_payment_id: paymentId, p_amount_paise: payment.amount });
    if (error) return NextResponse.json({ error: 'Payment was captured but order confirmation needs support review. Payment ID: ' + paymentId }, { status: 409 });
    return NextResponse.json({ success: true, order: data });
  } catch {
    return NextResponse.json({ error: 'Could not verify payment. Please contact support if money was deducted.' }, { status: 500 });
  }
}
