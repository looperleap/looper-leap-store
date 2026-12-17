import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { enforceRateLimit } from '@/lib/rate-limit';
export const dynamic = 'force-dynamic';
export async function POST(request) {
 const limit = await enforceRateLimit(request, 'public-coupon-check', 20, 60);
 if (limit.unavailable) return NextResponse.json({ error: 'Service is temporarily unavailable.' }, { status: 503 });
 if (!limit.allowed) return NextResponse.json({ error: 'Too many requests. Please wait and try again.' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } });
 if (!supabaseAdmin) return NextResponse.json({ error: 'Marketing service is not configured.' }, { status: 503 });
 try {
  const body = await request.json();
  const code = String(body.code || '').trim().toUpperCase();
  const market = String(body.market || 'IN').trim().toUpperCase();
  const subtotal = Number(body.subtotal);
  if (!/^[A-Z0-9_-]{3,32}$/.test(code) || !['IN','AE','SA'].includes(market) || !Number.isFinite(subtotal) || subtotal < 0) return NextResponse.json({ error: 'Enter a valid coupon, market and subtotal.' }, { status: 400 });
  const { data, error } = await supabaseAdmin.from('marketing_campaigns').select('name,coupon_code,discount_type,discount_value,minimum_order,maximum_discount,usage_limit,usage_count,starts_at,ends_at,market_codes,is_active').eq('coupon_code', code).maybeSingle();
  if (error) throw error;
  const now = Date.now();
  if (!data || !data.is_active || (data.starts_at && new Date(data.starts_at).getTime() > now) || (data.ends_at && new Date(data.ends_at).getTime() < now) || (data.usage_limit !== null && data.usage_count >= data.usage_limit) || !Array.isArray(data.market_codes) || !data.market_codes.includes(market)) return NextResponse.json({ valid: false, error: 'This coupon is not currently available.' }, { status: 404 });
  if (subtotal < Number(data.minimum_order || 0)) return NextResponse.json({ valid: false, error: 'Minimum order value for this coupon is not met.' }, { status: 400 });
  const raw = data.discount_type === 'PERCENT' ? subtotal * Number(data.discount_value) / 100 : Number(data.discount_value);
  const discount = Math.min(subtotal, data.maximum_discount == null ? raw : Math.min(raw, Number(data.maximum_discount)));
  return NextResponse.json({ valid: true, campaign: data.name, code: data.coupon_code, discount: Number(discount.toFixed(2)), discount_type: data.discount_type });
 } catch (error) { return NextResponse.json({ error: error.message || 'Coupon validation failed.' }, { status: 500 }); }
}
