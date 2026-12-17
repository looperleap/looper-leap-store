import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
const text = value => typeof value === 'string' ? value.trim() : '';

export async function POST(request) {
  try {
    if (process.env.RAZORPAY_CHECKOUT_ENABLED !== 'true') return NextResponse.json({ error: 'Online payment is temporarily disabled while payment and stock safeguards are being completed. Please choose Cash on Delivery.' }, { status: 503 });
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) return NextResponse.json({ error: 'Online payment is not configured yet. Please use Cash on Delivery.' }, { status: 503 });
    if (!supabaseAdmin) return NextResponse.json({ error: 'Payment service is unavailable.' }, { status: 503 });

    const country = request.cookies?.get('ll-country')?.value || 'IN';
    if (country !== 'IN') return NextResponse.json({ error: 'Online checkout is currently available for India only.' }, { status: 403 });

    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !authData.user) return NextResponse.json({ error: 'Please sign in before paying.' }, { status: 401 });

    const body = await request.json();
    if (!Array.isArray(body.items) || !body.items.length || body.items.length > 50) return NextResponse.json({ error: 'Your shopping bag is empty or invalid.' }, { status: 400 });

    // Merge repeated product/size lines before checking quantities or calculating price.
    const grouped = new Map();
    for (const item of body.items) {
      const id = text(item?.id), size = text(item?.size);
      const quantity = Number(item?.qty ?? item?.quantity);
      if (!/^[0-9a-f-]{36}$/i.test(id) || !size || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
        return NextResponse.json({ error: 'One or more bag items are invalid.' }, { status: 400 });
      }
      const key = id + '|' + size;
      const next = (grouped.get(key)?.quantity || 0) + quantity;
      if (next > 20) return NextResponse.json({ error: 'Maximum quantity per product size is 20.' }, { status: 400 });
      grouped.set(key, { id, size, quantity: next });
    }
    const requested = [...grouped.values()];
    const ids = [...new Set(requested.map(item => item.id))];
    const { data: products, error: productError } = await supabaseAdmin.from('products')
      .select('id,name,slug,sale_price,mrp,stock_qty,stock_by_size,sizes,image_url,is_active')
      .in('id', ids).eq('is_active', true);
    if (productError || !products || products.length !== ids.length) return NextResponse.json({ error: 'A product in your bag is no longer available.' }, { status: 409 });

    const byId = new Map(products.map(product => [product.id, product]));
    const totalsByProduct = new Map();
    let amount = 0;
    for (const item of requested) {
      const product = byId.get(item.id);
      if (Array.isArray(product.sizes) && product.sizes.length && !product.sizes.includes(item.size)) {
        return NextResponse.json({ error: product.name + ': selected size is unavailable.' }, { status: 409 });
      }
      totalsByProduct.set(item.id, (totalsByProduct.get(item.id) || 0) + item.quantity);
      if (product.stock_by_size && Number(product.stock_by_size[item.size] || 0) < item.quantity) {
        return NextResponse.json({ error: product.name + ': selected size has insufficient stock.' }, { status: 409 });
      }
      const price = Number(product.sale_price || product.mrp || 0);
      if (!Number.isFinite(price) || price <= 0) return NextResponse.json({ error: 'Invalid product price.' }, { status: 400 });
      amount += price * item.quantity;
    }
    for (const [id, quantity] of totalsByProduct) {
      const product = byId.get(id);
      if (!product.stock_by_size && Number(product.stock_qty || 0) < quantity) return NextResponse.json({ error: product.name + ': insufficient stock.' }, { status: 409 });
    }

    const paise = Math.round(amount * 100);
    if (!Number.isSafeInteger(paise) || paise < 100) return NextResponse.json({ error: 'Order amount is invalid.' }, { status: 400 });

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(keyId + ':' + keySecret).toString('base64'), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: paise, currency: 'INR',
        receipt: 'll_' + randomUUID().replace(/-/g, '').slice(0, 20),
        notes: { customer_user_id: authData.user.id }
      }),
      cache: 'no-store'
    });
    const gatewayOrder = await response.json();
    if (!response.ok) return NextResponse.json({ error: 'Payment gateway could not create the order. Please try again.' }, { status: 502 });

    return NextResponse.json({
      key_id: keyId, gateway_order_id: gatewayOrder.id, amount: gatewayOrder.amount, currency: gatewayOrder.currency,
      customer: { name: text(authData.user.user_metadata?.full_name), email: authData.user.email || '', contact: text(authData.user.user_metadata?.phone) }
    });
  } catch {
    return NextResponse.json({ error: 'Could not start payment. Please try again.' }, { status: 500 });
  }
}
