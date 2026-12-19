import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { readJsonBodyLimited } from '@/lib/request-body.mjs';
import { isAdminRequest } from '@/lib/admin-auth';
import { validateCouponDefinition } from '@/lib/india-only.mjs';

export const dynamic = 'force-dynamic';
const COLUMNS = 'id,code,discount_type,discount_value,min_order,max_discount,starts_at,expires_at,eligible_product_ids,eligible_categories,per_customer_limit,total_usage_limit,usage_count,active,updated_at';

export async function GET(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  const { data, error } = await supabaseAdmin.from('coupons').select(COLUMNS).order('updated_at', { ascending: false }).limit(250);
  if (error) return NextResponse.json({ error: 'Coupon storage is not ready. Apply the reviewed Stage 12 migration.' }, { status: 503 });
  return NextResponse.json({ coupons: data || [] });
}

export async function POST(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  try {
    const parsedBody = await readJsonBodyLimited(request, 16384);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Coupon request is too large.' : 'Invalid coupon request.' }, { status: parsedBody.status });
    const validated = validateCouponDefinition(parsedBody.data);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const { data, error } = await supabaseAdmin.from('coupons').insert(validated.value).select(COLUMNS).single();
    if (error) return NextResponse.json({ error: error.code === '23505' ? 'This coupon code already exists.' : 'Could not save coupon. Confirm the Stage 12 migration is applied.' }, { status: error.code === '23505' ? 409 : 503 });
    return NextResponse.json({ success: true, coupon: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Invalid coupon details.' }, { status: 400 });
  }
}

export async function PATCH(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  try {
    const parsedBody = await readJsonBodyLimited(request, 16384);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Request body is too large.' : 'Invalid JSON request.' }, { status: parsedBody.status });
    const body = parsedBody.data;
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return NextResponse.json({ error: 'Valid coupon ID is required.' }, { status: 400 });
    const validated = validateCouponDefinition(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const { data, error } = await supabaseAdmin.from('coupons').update({ ...validated.value, updated_at: new Date().toISOString() }).eq('id', id).select(COLUMNS).maybeSingle();
    if (error) return NextResponse.json({ error: 'Could not update coupon. Confirm the Stage 12 migration is applied.' }, { status: 503 });
    if (!data) return NextResponse.json({ error: 'Coupon not found.' }, { status: 404 });
    return NextResponse.json({ success: true, coupon: data });
  } catch {
    return NextResponse.json({ error: 'Invalid coupon details.' }, { status: 400 });
  }
}

export async function DELETE(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  try {
    const parsedBody = await readJsonBodyLimited(request, 16384);
    if (parsedBody.error) return NextResponse.json({ error: parsedBody.status === 413 ? 'Request body is too large.' : 'Invalid JSON request.' }, { status: parsedBody.status });
    const body = parsedBody.data;
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id)) return NextResponse.json({ error: 'Valid coupon ID is required.' }, { status: 400 });
    const { data, error } = await supabaseAdmin.from('coupons').update({ active: false, updated_at: new Date().toISOString() }).eq('id', id).select('id,code,active').maybeSingle();
    if (error) return NextResponse.json({ error: 'Could not archive coupon.' }, { status: 503 });
    if (!data) return NextResponse.json({ error: 'Coupon not found.' }, { status: 404 });
    return NextResponse.json({ success: true, coupon: data });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
