import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isValidIndianMobile, isValidIndianPincode } from '@/lib/india-only.mjs';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';

export const dynamic = 'force-dynamic';

const text = (value) => typeof value === 'string' ? value.trim() : '';

export async function POST(request) {
  try {
    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) return NextResponse.json({ error: 'Please sign in before placing an order.' }, { status: 401 });
    if (!supabaseAdmin) return NextResponse.json({ error: 'Database not connected. Complete Supabase setup first.' }, { status: 503 });

    // India-only Phase 1: this order endpoint accepts domestic Indian delivery details only.

    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !authData.user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });

    const parsedBody = await readJsonBodyLimited(request, 16 * 1024);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Order request is too large.' : 'Invalid order request.' }, { status: parsedBody.status });
    const body = parsedBody.data;

    const idempotencyKey = text(body.idempotency_key);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
      return NextResponse.json({ error: 'Checkout session expired. Refresh checkout and try again.' }, { status: 400 });
    }

    // Best-effort cleanup for abandoned Razorpay reservations; COD idempotency is independent.
    await supabaseAdmin.rpc('release_expired_payment_intents');
    const address = text(body.address);
    const city = text(body.city);
    const state = text(body.state);
    const pincode = text(body.pincode);
    const user = authData.user;
    const customerName = text(user.user_metadata?.full_name || body.customer_name);
    const phone = text(user.user_metadata?.phone || body.phone);
    if (!customerName || customerName.length > 100 || !isValidIndianMobile(phone) || !address || address.length > 250 || !city || city.length > 80 || !state || state.length > 80 || !isValidIndianPincode(pincode)) {
      return NextResponse.json({ error: 'Complete your name, 10-digit mobile number and valid delivery address.' }, { status: 400 });
    }
    if (body.payment_method === 'ONLINE') {
      return NextResponse.json({ error: 'Online payment is not configured. Choose Cash on Delivery.' }, { status: 400 });
    }
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) {
      return NextResponse.json({ error: 'Your cart is empty or contains too many items.' }, { status: 400 });
    }

    // Accept only product IDs, sizes and integer quantities from the browser.
    // Never trust client-supplied names, prices, stock or totals.
    const quantities = new Map();
    const requested = [];
    for (const item of body.items) {
      const id = text(item?.id);
      const size = text(item?.size);
      const qty = Number(item?.qty ?? item?.quantity);
      if (!/^[0-9a-f-]{36}$/i.test(id) || !size || !Number.isInteger(qty) || qty < 1 || qty > 20) {
        return NextResponse.json({ error: 'One or more cart items are invalid. Please review your bag.' }, { status: 400 });
      }
      const key = id + '|' + size;
      quantities.set(key, (quantities.get(key) || 0) + qty);
      if (quantities.get(key) > 20) return NextResponse.json({ error: 'Maximum quantity per product size is 20.' }, { status: 400 });
      requested.push({ id, size, qty });
    }

    const productIds = [...new Set(requested.map(item => item.id))];
    let { data: products, error: productError } = await supabaseAdmin
      .from('products')
      .select('id,name,slug,category,sale_price,mrp,stock_qty,stock_by_size,sizes,image_url,is_active,hsn_code,gst_rate')
      .in('id', productIds)
      .eq('is_active', true);
    if (productError && /hsn_code|gst_rate|schema cache/i.test(productError.message || '')) {
      const fallback = await supabaseAdmin.from('products').select('id,name,slug,category,sale_price,mrp,stock_qty,stock_by_size,sizes,image_url,is_active').in('id', productIds).eq('is_active', true);
      if (fallback.error) throw fallback.error;
      products = fallback.data;
    } else if (productError) throw productError;
    if (!products || products.length !== productIds.length) {
      return NextResponse.json({ error: 'A product in your bag is no longer available.' }, { status: 400 });
    }

    const byId = new Map(products.map(product => [product.id, product]));
    const totalByProduct = new Map();
    const normalizedItems = [];
    for (const item of requested) {
      const product = byId.get(item.id);
      const allowedSizes = Array.isArray(product.sizes) ? product.sizes : [];
      if (allowedSizes.length && !allowedSizes.includes(item.size)) {
        return NextResponse.json({ error: product.name + ': selected size is no longer available.' }, { status: 400 });
      }
      totalByProduct.set(item.id, (totalByProduct.get(item.id) || 0) + item.qty);
      const price = Number(product.sale_price || product.mrp || 0);
      if (!Number.isFinite(price) || price < 0) throw new Error('Invalid product price configuration.');
      normalizedItems.push({
        id: product.id,
        slug: product.slug,
        name: product.name,
        category: product.category,
        size: item.size,
        quantity: item.qty,
        sale_price: price,
        image_url: product.image_url || null,
        ...(product.hsn_code && product.gst_rate !== null && product.gst_rate !== undefined ? { hsn_code: product.hsn_code, gst_rate: Number(product.gst_rate) } : {})
      });
    }
    const totalAmount = normalizedItems.reduce((sum, item) => sum + item.sale_price * item.quantity, 0);
    const orderPayload = {
      user_id: user.id,
      customer_name: customerName,
      email: user.email || '',
      phone,
      address,
      city,
      state,
      pincode,
      items: normalizedItems,
      total_amount: Number(totalAmount.toFixed(2)),
      payment_method: 'COD',
      status: 'Placed',
      coupon_code: text(body.coupon_code).toUpperCase() || null
    };
    if (orderPayload.coupon_code && !/^[A-Z0-9_-]{3,32}$/.test(orderPayload.coupon_code)) {
      return NextResponse.json({ error: 'Invalid coupon code.' }, { status: 400 });
    }

    // The database wrapper serializes requests by (user_id, idempotency_key),
    // fingerprints the server-normalized payload and invokes the existing atomic
    // stock/coupon order function exactly once.
    const { data, error } = await supabaseAdmin.rpc('place_cod_order_idempotent', {
      p_order: orderPayload,
      p_idempotency_key: idempotencyKey
    });
    if (error) {
      const conflict = /only .* left|insufficient stock|unavailable|no longer available|invalid item quantity or size/i.test(error.message || '');
      const couponFailure = /COUPON:/i.test(error.message || '');
      const idempotencyConflict = /checkout details changed|idempotency/i.test(error.message || '');
      const migrationMissing = /place_cod_order_idempotent.*(not found|schema cache)|could not find the function/i.test(error.message || '');
      // Never expose internal stock quantities or raw database messages to customers.
      return NextResponse.json({
        error: migrationMissing
          ? 'COD retry protection is not enabled in this test environment yet.'
          : idempotencyConflict
            ? 'Your checkout details changed. Refresh checkout to start a new order attempt.'
            : couponFailure
              ? (error.message.split('COUPON:')[1] || 'Coupon is no longer valid. Please reapply it.').trim()
              : conflict
                ? 'Sorry, this size is currently unavailable or the requested quantity cannot be fulfilled. Please update your bag.'
                : 'We could not place your order right now. Please try again.'
      }, { status: migrationMissing ? 503 : (idempotencyConflict || conflict) ? 409 : couponFailure ? 422 : 500 });
    }
    return NextResponse.json({ order: data?.order || data, replayed: Boolean(data?.replayed) }, { status: data?.replayed ? 200 : 201 });
  } catch (error) {
    console.error('Order creation failed:', error);
    return NextResponse.json({ error: 'Order failed. Please try again.' }, { status: 500 });
  }
}
