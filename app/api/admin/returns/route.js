import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';
const STATUSES = ['Requested', 'Approved', 'Rejected', 'Received', 'Refunded'];

export async function GET(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  const { data, error } = await supabaseAdmin
    .from('order_returns')
    .select('id,order_id,customer_phone,reason,status,created_at')
    .order('created_at', { ascending: false })
    .limit(250);
  if (error) return NextResponse.json({ error: 'Could not load return requests.' }, { status: 500 });
  return NextResponse.json({ returns: data || [] });
}

export async function PATCH(request) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  try {
    const body = await request.json();
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const status = typeof body.status === 'string' ? body.status.trim() : '';
    if (!/^[0-9a-f-]{36}$/i.test(id) || !STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Select a valid return request and status.' }, { status: 400 });
    }
    const { data, error } = await supabaseAdmin
      .from('order_returns')
      .update({ status })
      .eq('id', id)
      .select('id,order_id,status')
      .maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Return request not found.' }, { status: 404 });
    return NextResponse.json({ success: true, return_request: data });
  } catch {
    return NextResponse.json({ error: 'Could not update the return request.' }, { status: 500 });
  }
}
