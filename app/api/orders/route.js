import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const customer = {
      customer_name: String(body.customer_name || '').trim(),
      phone: String(body.phone || '').trim(),
      email: String(body.email || '').trim() || null,
      address: String(body.address || '').trim(),
      city: String(body.city || '').trim(),
      state: String(body.state || '').trim(),
      pincode: String(body.pincode || '').trim()
    };

    if (!customer.customer_name || !/^[0-9]{10}$/.test(customer.phone) ||
        !customer.address || !customer.city || !customer.state || !/^[0-9]{6}$/.test(customer.pincode)) {
      return NextResponse.json({ error: 'Enter your name, valid 10-digit mobile number, full address, city, state and 6-digit PIN code.' }, { status: 400 });
    }
    if (body.payment_method && body.payment_method !== 'COD') {
      return NextResponse.json({ error: 'Only Cash on Delivery is currently available.' }, { status: 400 });
    }
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Order service is not configured yet. Please try again later.' }, { status: 503 });
    }

    const requested = Array.isArray(body.items) ? body.items : [];
    if (!requested.length || requested.length > 50) {
      return NextResponse.json({ error: 'Your bag is empty or contains too many different items.' }, { status: 400 });
    }

    const quantities = new Map();
    for (const item of requested) {
      const productId = String(item.product_id || '').trim();
      const size = String(item.size || 'Free Size').trim();
      const quantity = Number(item.quantity);
      if (!productId || !size || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
        return NextResponse.json({ error: 'One of your cart items is invalid. Please review your bag.' }, { status: 400 });
      }
      const key = productId + '::' + size;
      quantities.set(key, (quantities.get(key) || 0) + quantity);
    }

    const productIds = [...new Set(requested.map((item) => String(item.product_id).trim()))];
    const { data: products, error: productError } = await supabaseAdmin
      .from('products')
      .select('id,name,slug,mrp,sale_price,stock_qty,sizes,image_url,is_active')
      .in('id', productIds);
    if (productError) throw productError;

    const productMap = new Map((products || []).map((product) => [product.id, product]));
    const orderItems = [];
    let totalAmount = 0;

    for (const [key, quantity] of quantities.entries()) {
      const [productId, size] = key.split('::');
      const product = productMap.get(productId);
      if (!product || product.is_active === false) {
        return NextResponse.json({ error: 'A product in your bag is no longer available. Please refresh your bag.' }, { status: 409 });
      }
      if (Array.isArray(product.sizes) && product.sizes.length && !product.sizes.includes(size)) {
        return NextResponse.json({ error: `${product.name} is not available in size ${size}. Please update your bag.` }, { status: 409 });
      }
      if (Number(product.stock_qty || 0) < quantity) {
        return NextResponse.json({ error: `${product.name} has only ${Number(product.stock_qty || 0)} item(s) in stock for this order.` }, { status: 409 });
      }
      const unitPrice = Number(product.sale_price || product.mrp || 0);
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        return NextResponse.json({ error: 'A product price is invalid. Please contact the store.' }, { status: 500 });
      }
      const lineTotal = Math.round(unitPrice * quantity * 100) / 100;
      totalAmount += lineTotal;
      orderItems.push({
        product_id: product.id,
        slug: product.slug,
        name: product.name,
        size,
        quantity,
        unit_price: unitPrice,
        line_total: lineTotal,
        image_url: product.image_url || null
      });
    }

    totalAmount = Math.round(totalAmount * 100) / 100;
    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .insert({
        ...customer,
        items: orderItems,
        total_amount: totalAmount,
        payment_method: 'COD',
        status: 'Placed'
      })
      .select('id,customer_name,total_amount,payment_method,status,created_at')
      .single();

    if (orderError) throw orderError;
    return NextResponse.json({ success: true, order }, { status: 201 });
  } catch (error) {
    console.error('Order creation error:', error);
    return NextResponse.json({ error: 'We could not place your order right now. Please try again.' }, { status: 500 });
  }
}
