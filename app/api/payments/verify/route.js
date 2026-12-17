import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const text = value => typeof value === 'string' ? value.trim() : '';

export async function POST(request) {
  try {
    if (process.env.RAZORPAY_CHECKOUT_ENABLED !== 'true') return NextResponse.json({ error: 'Online payment verification is disabled.' }, { status: 503 });
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret || !supabaseAdmin) return NextResponse.json({ error: 'Payment verification is unavailable.' }, { status: 503 });

    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !authData.user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });

    const body = await request.json();
    const gatewayOrderId = text(body.razorpay_order_id);
    const paymentId = text(body.razorpay_payment_id);
    const suppliedSignature = text(body.razorpay_signature);
    if (!gatewayOrderId || !paymentId || !/^[a-f0-9]{64}$/i.test(suppliedSignature)) {
      return NextResponse.json({ error: 'Payment verification details are incomplete.' }, { status: 400 });
    }

    const expected = createHmac('sha256', secret).update(gatewayOrderId + '|' + paymentId).digest('hex');
    const expectedBuffer = Buffer.from(expected, 'hex');
    const suppliedBuffer = Buffer.from(suppliedSignature, 'hex');
    if (expectedBuffer.length !== suppliedBuffer.length || !timingSafeEqual(expectedBuffer, suppliedBuffer)) {
      return NextResponse.json({ error: 'Payment could not be verified. Please contact support before retrying.' }, { status: 400 });
    }

    const country = request.cookies?.get('ll-country')?.value || 'IN';
    if (country !== 'IN') return NextResponse.json({ error: 'Online checkout is currently available for India only.' }, { status: 403 });

    const keyId = process.env.RAZORPAY_KEY_ID;
    if (!keyId) return NextResponse.json({ error: 'Payment gateway is not configured.' }, { status: 503 });
    const gatewayAuth = 'Basic ' + Buffer.from(keyId + ':' + secret).toString('base64');
    const [gatewayOrderResponse, paymentResponse] = await Promise.all([
      fetch('https://api.razorpay.com/v1/orders/' + encodeURIComponent(gatewayOrderId), {
        headers: { Authorization: gatewayAuth }, cache: 'no-store'
      }),
      fetch('https://api.razorpay.com/v1/payments/' + encodeURIComponent(paymentId), {
        headers: { Authorization: gatewayAuth }, cache: 'no-store'
      })
    ]);
    if (!gatewayOrderResponse.ok || !paymentResponse.ok) {
      return NextResponse.json({ error: 'Could not confirm payment with the gateway. Please contact support with payment ID: ' + paymentId }, { status: 502 });
    }
    const gatewayOrder = await gatewayOrderResponse.json();
    const gatewayPayment = await paymentResponse.json();
    const user = authData.user;
    if (gatewayOrder.notes?.customer_user_id !== user.id || gatewayPayment.order_id !== gatewayOrderId ||
        gatewayPayment.status !== 'captured' || gatewayPayment.currency !== 'INR' ||
        gatewayPayment.amount !== gatewayOrder.amount) {
      return NextResponse.json({ error: 'Payment details do not match this checkout. Contact support with payment ID: ' + paymentId }, { status: 400 });
    }

    const { data: existing, error: existingError } = await supabaseAdmin
      .from('orders')
      .select('id,status,payment_status')
      .eq('gateway_order_id', gatewayOrderId)
      .maybeSingle();
    if (existingError) return NextResponse.json({ error: 'Could not confirm the order. Contact support with your payment reference.' }, { status: 500 });
    if (existing) return NextResponse.json({ success: true, order: existing, already_processed: true });

    const address = text(body.address);
    const city = text(body.city);
    const state = text(body.state);
    const pincode = text(body.pincode);
    const customerName = text(user.user_metadata?.full_name || body.customer_name);
    const phone = text(user.user_metadata?.phone || body.phone);
    if (!customerName || !/^[0-9]{10}$/.test(phone) || !address || !city || !state || !/^[0-9]{6}$/.test(pincode)) {
      return NextResponse.json({ error: 'Payment received, but delivery details are incomplete. Contact support with payment ID: ' + paymentId }, { status: 400 });
    }
    if (!Array.isArray(body.items) || !body.items.length || body.items.length > 50) {
      return NextResponse.json({ error: 'Payment received, but order items are invalid. Contact support with payment ID: ' + paymentId }, { status: 400 });
    }

    const requested = [];
    const quantities = new Map();
    for (const item of body.items) {
      const id = text(item?.id), size = text(item?.size);
      const quantity = Number(item?.qty ?? item?.quantity);
      if (!/^[0-9a-f-]{36}$/i.test(id) || !size || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
        return NextResponse.json({ error: 'Payment received, but order items need support review. Payment ID: ' + paymentId }, { status: 400 });
      }
      const key = id + '|' + size;
      quantities.set(key, (quantities.get(key) || 0) + quantity);
      if (quantities.get(key) > 20) return NextResponse.json({ error: 'Payment received, but order quantities need support review. Payment ID: ' + paymentId }, { status: 400 });
      requested.push({ id, size, quantity });
    }

    const ids = [...new Set(requested.map(item => item.id))];
    const { data: products, error: productError } = await supabaseAdmin
      .from('products')
      .select('id,name,slug,sale_price,mrp,stock_by_size,sizes,image_url,is_active')
      .in('id', ids)
      .eq('is_active', true);
    if (productError || !products || products.length !== ids.length) {
      return NextResponse.json({ error: 'Payment received, but a product is unavailable. Contact support with payment ID: ' + paymentId }, { status: 409 });
    }

    const byId = new Map(products.map(product => [product.id, product]));
    const normalizedItems = [];
    for (const item of requested) {
      const product = byId.get(item.id);
      if (Array.isArray(product.sizes) && product.sizes.length && !product.sizes.includes(item.size)) {
        return NextResponse.json({ error: 'Payment received, but the selected size needs support review. Payment ID: ' + paymentId }, { status: 409 });
      }
      const price = Number(product.sale_price || product.mrp || 0);
      if (!Number.isFinite(price) || price <= 0) return NextResponse.json({ error: 'Payment received, but pricing needs support review. Payment ID: ' + paymentId }, { status: 409 });
      normalizedItems.push({ id: product.id, slug: product.slug, name: product.name, size: item.size, quantity: item.quantity, sale_price: price, image_url: product.image_url || null });
    }

    const totalAmount = normalizedItems.reduce((sum, item) => sum + item.sale_price * item.quantity, 0);
    if (Math.round(totalAmount * 100) !== gatewayPayment.amount) {
      return NextResponse.json({ error: 'The paid amount does not match the current cart total. Contact support with payment ID: ' + paymentId }, { status: 409 });
    }
    const orderPayload = {
      user_id: user.id, customer_name: customerName, email: user.email || '', phone,
      address, city, state, pincode, items: normalizedItems,
      total_amount: Number(totalAmount.toFixed(2)),
      payment_method: 'ONLINE', payment_status: 'Paid',
      payment_provider: 'RAZORPAY', gateway_order_id: gatewayOrderId,
      gateway_payment_id: paymentId, gateway_signature: suppliedSignature
    };

    const { data, error } = await supabaseAdmin.rpc('place_order_with_stock', { p_order: orderPayload });
    if (error) {
      return NextResponse.json({ error: 'Payment was verified, but stock/order confirmation needs support review. Payment ID: ' + paymentId }, { status: 409 });
    }
    return NextResponse.json({ success: true, order: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Could not verify payment. Please contact support if money was deducted.' }, { status: 500 });
  }
}
