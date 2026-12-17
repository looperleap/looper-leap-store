import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { MARKET_CONFIG, getMarketFromRequest } from '@/lib/market-config';

export const dynamic = 'force-dynamic';

const text = value => typeof value === 'string' ? value.trim() : '';

export async function POST(request) {
  try {
    const country = getMarketFromRequest(request);
    const market = MARKET_CONFIG[country];
    const body = await request.json();
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) {
      return NextResponse.json({ error: 'Your bag is empty or contains too many items.' }, { status: 400 });
    }
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Pricing service is temporarily unavailable.' }, { status: 503 });
    }

    const requested = [];
    const quantities = new Map();
    for (const item of body.items) {
      const id = text(item?.id);
      const size = text(item?.size);
      const quantity = Number(item?.quantity ?? item?.qty);
      if (!/^[0-9a-f-]{36}$/i.test(id) || !size || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
        return NextResponse.json({ error: 'One or more bag items are invalid.' }, { status: 400 });
      }
      const key = id + '|' + size;
      quantities.set(key, (quantities.get(key) || 0) + quantity);
      if (quantities.get(key) > 20) {
        return NextResponse.json({ error: 'Maximum quantity per product size is 20.' }, { status: 400 });
      }
      requested.push({ id, size, quantity });
    }

    const ids = [...new Set(requested.map(item => item.id))];
    const { data: products, error } = await supabaseAdmin
      .from('products')
      .select('id,name,slug,mrp,sale_price,country_pricing,sizes,is_active')
      .in('id', ids)
      .eq('is_active', true);
    if (error || !products || products.length !== ids.length) {
      return NextResponse.json({ error: 'A product in your bag is no longer available.' }, { status: 409 });
    }

    const byId = new Map(products.map(product => [product.id, product]));
    const lines = [];
    let total = 0;
    for (const item of requested) {
      const product = byId.get(item.id);
      if (Array.isArray(product.sizes) && product.sizes.length && !product.sizes.includes(item.size)) {
        return NextResponse.json({ error: product.name + ': selected size is unavailable.' }, { status: 409 });
      }

      let mrp;
      let salePrice;
      if (country === 'IN') {
        mrp = Number(product.mrp || 0);
        salePrice = Number(product.sale_price || product.mrp || 0);
      } else {
        const local = product.country_pricing?.[country];
        if (!local || local.enabled !== true) {
          return NextResponse.json({ error: product.name + ' is not currently listed for ' + market.name + '.' }, { status: 409 });
        }
        mrp = Number(local.mrp || 0);
        salePrice = Number(local.sale_price || 0);
      }

      if (!Number.isFinite(mrp) || !Number.isFinite(salePrice) || mrp <= 0 || salePrice <= 0 || salePrice > mrp) {
        return NextResponse.json({ error: product.name + ' has an invalid market price. Please contact support.' }, { status: 409 });
      }
      total += salePrice * item.quantity;
      lines.push({
        productId: product.id,
        name: product.name,
        slug: product.slug,
        size: item.size,
        quantity: item.quantity,
        mrp,
        unitPrice: salePrice,
        lineTotal: Number((salePrice * item.quantity).toFixed(2))
      });
    }

    return NextResponse.json({
      market: country,
      currency: market.currency,
      locale: market.locale,
      symbol: market.symbol,
      lines,
      subtotal: Number(total.toFixed(2)),
      shipping: null,
      taxes: null,
      total: null,
      checkoutEnabled: market.checkoutEnabled,
      checkoutNotice: market.checkoutNotice,
      taxNotice: market.taxNotice,
      quoteOnly: !market.checkoutEnabled,
      disclaimer: 'This is a catalogue price quote only. Shipping, taxes, duties and final payable total are not calculated until the market setup is approved.'
    }, {
      headers: { 'Cache-Control': 'no-store, max-age=0' }
    });
  } catch {
    return NextResponse.json({ error: 'Could not calculate the market price. Please try again.' }, { status: 500 });
  }
}
