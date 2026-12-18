import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';

export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request) {
  try {
    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) return NextResponse.json({ error: 'Sign in to apply a coupon.' }, { status: 401 });
    if (!supabaseAdmin) return NextResponse.json({ error: 'Coupon service is unavailable.' }, { status: 503 });
    const { data: auth, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !auth.user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });

    const parsedBody = await readJsonBodyLimited(request, 8192);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Request body is too large.' : 'Invalid JSON request.' }, { status: parsedBody.status });
    const body = parsedBody.data;
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return NextResponse.json({ error: 'Enter a valid coupon code.' }, { status: 400 });
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) return NextResponse.json({ error: 'Your shopping bag is empty or invalid.' }, { status: 400 });

    const requested = [];
    for (const item of body.items) {
      const id = typeof item?.id === 'string' ? item.id.trim() : '';
      const quantity = Number(item?.quantity);
      if (!UUID.test(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) return NextResponse.json({ error: 'Your shopping bag contains an invalid item.' }, { status: 400 });
      requested.push({ id, quantity });
    }
    const ids = [...new Set(requested.map(item => item.id))];
    const { data: products, error: productError } = await supabaseAdmin.from('products')
      .select('id,name,category,sale_price,mrp,is_active')
      .in('id', ids).eq('is_active', true);
    if (productError) throw productError;
    if (!products || products.length !== ids.length) return NextResponse.json({ error: 'A product in your bag is no longer available.' }, { status: 400 });

    const byId = new Map(products.map(product => [product.id, product]));
    const items = requested.map(item => {
      const product = byId.get(item.id);
      return { id: product.id, category: product.category, sale_price: Number(product.sale_price || product.mrp || 0), quantity: item.quantity };
    });
    const subtotal = items.reduce((sum, item) => sum + item.sale_price * item.quantity, 0);
    const { data, error } = await supabaseAdmin.rpc('quote_coupon', {
      p_code: code, p_customer_id: auth.user.id, p_email: auth.user.email || '',
      p_order_amount: Number(subtotal.toFixed(2)), p_items: items
    });
    if (error) return NextResponse.json({ error: 'Coupon service is not ready. Apply the reviewed Stage 12 database migration first.' }, { status: 503 });
    if (!data?.valid) return NextResponse.json({ error: data?.reason || 'Coupon cannot be applied.' }, { status: 422 });
    await supabaseAdmin.from('marketing_events').insert({ event_type: 'coupon_validated', user_id: auth.user.id, email: auth.user.email || '', coupon_id: data.coupon_id, metadata: { code: data.code, discount_amount: data.discount_amount, currency: 'INR' } });
    return NextResponse.json({ success: true, quote: data });
  } catch (error) {
    console.error('Coupon validation error:', error);
    return NextResponse.json({ error: 'Could not validate this coupon right now.' }, { status: 500 });
  }
}
