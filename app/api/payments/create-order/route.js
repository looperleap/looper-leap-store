import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase';
import { isValidIndianMobile, isValidIndianPincode } from '@/lib/india-only.mjs';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';

export const dynamic = 'force-dynamic';
const text = value => typeof value === 'string' ? value.trim() : '';
const CHECKOUT_KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request) {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID, keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret || !supabaseAdmin) return NextResponse.json({ error: 'Online payment is not configured. Please choose Cash on Delivery.' }, { status: 503 });
    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) return NextResponse.json({ error: 'Sign in before starting payment.' }, { status: 401 });
    const { data: auth, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !auth.user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });
    const parsedBody = await readJsonBodyLimited(request, 16 * 1024);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Payment request is too large.' : 'Invalid payment request.' }, { status: parsedBody.status });
    const body = parsedBody.data;
    const customerName = text(body.customer_name), phone = text(body.phone), email = text(auth.user.email);
    const address = text(body.address), city = text(body.city), state = text(body.state), pincode = text(body.pincode);
    if (!customerName || customerName.length > 100 || !isValidIndianMobile(phone) || !address || address.length > 250 || !city || city.length > 80 || !state || state.length > 80 || !isValidIndianPincode(pincode)) {
      return NextResponse.json({ error: 'Enter a valid Indian name, 10-digit mobile number and complete delivery address with six-digit PIN code.' }, { status: 400 });
    }
    if (!CHECKOUT_KEY.test(text(body.idempotency_key))) return NextResponse.json({ error: 'Refresh checkout and try payment again.' }, { status: 400 });
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) return NextResponse.json({ error: 'Your shopping bag is empty or invalid.' }, { status: 400 });
    const requested = [], quantities = new Map();
    for (const item of body.items) {
      const id = text(item?.id), size = text(item?.size), quantity = Number(item?.quantity);
      if (!UUID.test(id) || !size || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) return NextResponse.json({ error: 'One or more cart items are invalid.' }, { status: 400 });
      const key = id + '|' + size; quantities.set(key, (quantities.get(key) || 0) + quantity);
      if (quantities.get(key) > 20) return NextResponse.json({ error: 'Maximum quantity per size is 20.' }, { status: 400 });
      requested.push({ id, size, quantity });
    }
    const release = await supabaseAdmin.rpc('release_expired_payment_intents');
    if (release.error) return NextResponse.json({ error: 'Payment reservation storage is not activated yet. Apply the reviewed India payment migration after approval.' }, { status: 503 });
    const ids = [...new Set(requested.map(item => item.id))];
    const { data: products, error: productError } = await supabaseAdmin.from('products')
      .select('id,name,slug,category,mrp,sale_price').in('id', ids).eq('is_active', true);
    if (productError || !products || products.length !== ids.length) return NextResponse.json({ error: 'A product in your bag is no longer available.' }, { status: 409 });
    const byId = new Map(products.map(product => [product.id, product]));
    const items = requested.map(item => {
      const product = byId.get(item.id);
      return { ...item, sale_price: Number(product.sale_price || product.mrp || 0), category: product.category || '' };
    });
    const subtotal = items.reduce((sum,item)=>sum+item.sale_price*item.quantity,0);
    if (!Number.isFinite(subtotal) || subtotal <= 0) return NextResponse.json({ error: 'Order total is invalid.' }, { status: 400 });
    const couponCode = text(body.coupon_code).toUpperCase() || null;
    // quote_coupon is only a price preview. The payment-intent INSERT trigger
    // reserves the coupon quota atomically with the stock reservation below.
    let discount = 0;
    if (couponCode) {
      const { data: reservationReady, error: readinessError } = await supabaseAdmin.rpc('online_coupon_reservation_ready');
      if (readinessError || reservationReady !== true) {
        return NextResponse.json({ error: 'Online coupon reservations are not activated. Please remove the coupon or choose Cash on Delivery.' }, { status: 503 });
      }
      const { data: quote, error: quoteError } = await supabaseAdmin.rpc('quote_coupon', {
        p_code: couponCode, p_customer_id: auth.user.id, p_email: email, p_order_amount: subtotal, p_items: items,
      });
      if (quoteError) return NextResponse.json({ error: 'Coupon payment is awaiting the Stage 12 database activation.' }, { status: 503 });
      if (!quote?.valid) return NextResponse.json({ error: quote?.reason || 'Coupon is no longer valid.' }, { status: 400 });
      discount = Number(quote.discount_amount || 0);
    }
    const amountPaise = Math.round((subtotal - discount) * 100);
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 100) return NextResponse.json({ error: 'Payment amount must be at least ₹1.' }, { status: 400 });
    const checkoutKey = text(body.idempotency_key);
    const checkoutOrder = {
      user_id: auth.user.id, customer_name: customerName, email, phone, address, city, state, pincode,
      items: requested, coupon_code: couponCode,
    };
    const begin = await supabaseAdmin.rpc('begin_payment_checkout_attempt', {
      p_order: checkoutOrder, p_amount_paise: amountPaise, p_checkout_key: checkoutKey,
    });
    if (begin.error) return NextResponse.json({ error: 'Could not reserve inventory for this payment. Please retry.' }, { status: 409 });
    const attempt = begin.data;
    if (attempt?.action === 'busy') {
      return NextResponse.json({ error: 'Your payment attempt is already being prepared. Wait briefly and retry.' }, { status: 409, headers: { 'Retry-After': String(attempt.retry_after_seconds || 15) } });
    }
    if (attempt?.action === 'paid') {
      return NextResponse.json({ error: 'This checkout has already been paid. Open your account orders to view the confirmed order.' }, { status: 409 });
    }
    if (attempt?.action === 'reuse' && attempt.gateway_order_id) {
      if (Number(attempt.amount_paise) !== amountPaise) return NextResponse.json({ error: 'Cart changed. Refresh checkout to start a new payment.' }, { status: 409 });
      return NextResponse.json({ key_id: keyId, gateway_order_id: attempt.gateway_order_id, amount: amountPaise, currency: 'INR' });
    }
    if (attempt?.action !== 'create' || !attempt.reservation_token || Number(attempt.amount_paise) !== amountPaise) {
      return NextResponse.json({ error: 'Checkout reservation could not be confirmed. Refresh your bag.' }, { status: 409 });
    }

    let gateway;
    try {
      const gatewayResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: { Authorization: 'Basic ' + Buffer.from(keyId + ':' + keySecret).toString('base64'), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amountPaise, currency: 'INR',
          receipt: 'll_' + attempt.reservation_token.replace(/^pending_/, '').slice(0, 32),
          notes: { user_id: auth.user.id, checkout_key: checkoutKey },
        }),
        cache: 'no-store',
      });
      gateway = await gatewayResponse.json();
      if (!gatewayResponse.ok || !/^order_[A-Za-z0-9]+$/.test(gateway.id || '') || Number(gateway.amount) !== amountPaise || gateway.currency !== 'INR') {
        const released = await supabaseAdmin.rpc('release_payment_checkout_reservation', {
          p_user_id: auth.user.id, p_checkout_key: checkoutKey, p_reservation_token: attempt.reservation_token,
        });
        if (released.error || released.data !== true) {
          return NextResponse.json({ error: 'Gateway order failed, but the inventory hold could not be confirmed as released. Do not retry with a new cart; wait briefly and contact support if the hold remains.' }, { status: 503 });
        }
        return NextResponse.json({ error: 'Payment gateway could not create an order. Inventory was released; please retry.' }, { status: 502 });
      }
    } catch {
      const released = await supabaseAdmin.rpc('release_payment_checkout_reservation', {
        p_user_id: auth.user.id, p_checkout_key: checkoutKey, p_reservation_token: attempt.reservation_token,
      });
      if (released.error || released.data !== true) {
        return NextResponse.json({ error: 'Gateway request failed and inventory release could not be confirmed. The short reservation lease will recover automatically; retry shortly.' }, { status: 503 });
      }
      return NextResponse.json({ error: 'Payment gateway request failed. Inventory reservation was released; please retry.' }, { status: 502 });
    }

    let finalized = await supabaseAdmin.rpc('complete_payment_checkout_attempt', {
      p_user_id: auth.user.id, p_checkout_key: checkoutKey,
      p_reservation_token: attempt.reservation_token, p_gateway_order_id: gateway.id,
    });
    if (finalized.error) {
      finalized = await supabaseAdmin.rpc('complete_payment_checkout_attempt', {
        p_user_id: auth.user.id, p_checkout_key: checkoutKey,
        p_reservation_token: attempt.reservation_token, p_gateway_order_id: gateway.id,
      });
    }
    if (finalized.error || !finalized.data?.gateway_order_id) {
      return NextResponse.json({ error: 'Payment order was created but could not be finalized. Retry shortly with the same checkout session.' }, { status: 503 });
    }
    return NextResponse.json({ key_id: keyId, gateway_order_id: gateway.id, amount: amountPaise, currency: 'INR' });
  } catch {
    return NextResponse.json({ error: 'Could not start secure online payment. Please try again.' }, { status: 500 });
  }
}
