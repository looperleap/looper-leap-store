import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase';
import { isValidIndianMobile, isValidIndianPincode } from '@/lib/india-only.mjs';

export const dynamic = 'force-dynamic';
const text = value => typeof value === 'string' ? value.trim() : '';\nconst CHECKOUT_KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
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
    const body = await request.json();
    const customerName = text(body.customer_name), phone = text(body.phone), email = text(auth.user.email);
    const address = text(body.address), city = text(body.city), state = text(body.state), pincode = text(body.pincode);
    if (!customerName || !isValidIndianMobile(phone) || !address || !city || !state || !isValidIndianPincode(pincode)) {
      return NextResponse.json({ error: 'Enter a valid Indian name, 10-digit mobile number and complete delivery address with six-digit PIN code.' }, { status: 400 });
    }
    if (!CHECKOUT_KEY.test(text(body.idempotency_key))) return NextResponse.json({ error: 'Refresh checkout and try payment again.' }, { status: 400 });\n    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) return NextResponse.json({ error: 'Your shopping bag is empty or invalid.' }, { status: 400 });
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
    let discount = 0;
    if (couponCode) {
      const { data: quote, error: quoteError } = await supabaseAdmin.rpc('quote_coupon', {
        p_code: couponCode, p_customer_id: auth.user.id, p_email: email, p_order_amount: subtotal, p_items: items,
      });
      if (quoteError) return NextResponse.json({ error: 'Coupon payment is awaiting the Stage 12 database activation.' }, { status: 503 });
      if (!quote?.valid) return NextResponse.json({ error: quote?.reason || 'Coupon is no longer valid.' }, { status: 400 });
      discount = Number(quote.discount_amount || 0);
    }
    const amountPaise = Math.round((subtotal - discount) * 100);
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 100) return NextResponse.json({ error: 'Payment amount must be at least ₹1.' }, { status: 400 });
    const gatewayResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(keyId + ':' + keySecret).toString('base64'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt: 'll_' + randomUUID().replace(/-/g,'').slice(0,20), notes: { user_id: auth.user.id } }),
      cache: 'no-store',
    });
    const gateway = await gatewayResponse.json();
    if (!gatewayResponse.ok || !gateway.id) return NextResponse.json({ error: 'Payment gateway could not create an order. Please try again.' }, { status: 502 });
    const reservation = await supabaseAdmin.rpc('reserve_order_stock_for_payment_idempotent', {
      p_order: { user_id: auth.user.id, customer_name: customerName, email, phone, address, city, state, pincode, items: requested, coupon_code: couponCode },
      p_gateway_order_id: gateway.id, p_amount_paise: amountPaise, p_checkout_key: text(body.idempotency_key),
    });
    if (reservation.error) {
      const couponFailure = /COUPON:/i.test(reservation.error.message || '');
      return NextResponse.json({ error: couponFailure ? 'Coupon could not be reserved. Reapply it and try again.' : 'Stock changed or could not be reserved. Refresh your bag and try again.' }, { status: 409 });
    }
    const reservedIntent = reservation.data;\n    if (!reservedIntent?.gateway_order_id || Math.round(Number(reservedIntent.total_amount) * 100) !== amountPaise) return NextResponse.json({ error: 'Payment reservation could not be confirmed. Please refresh checkout.' }, { status: 409 });\n    return NextResponse.json({ key_id: keyId, gateway_order_id: reservedIntent.gateway_order_id, amount: amountPaise, currency: 'INR' });
  } catch {
    return NextResponse.json({ error: 'Could not start secure online payment. Please try again.' }, { status: 500 });
  }
}
