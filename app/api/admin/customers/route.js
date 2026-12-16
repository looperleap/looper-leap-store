import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const supplied = request.headers.get('x-admin-password');
  if (!process.env.ADMIN_PASSWORD || supplied !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  }
  if (!supabaseAdmin) return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });

  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) return NextResponse.json({ error: error.message || 'Could not load customers' }, { status: 500 });

  const customers = (data.users || []).map(user => ({
    id: user.id,
    name: user.user_metadata?.full_name || '',
    email: user.email || '',
    phone: user.user_metadata?.phone || user.phone || '',
    created_at: user.created_at,
    email_confirmed_at: user.email_confirmed_at || null,
    last_sign_in_at: user.last_sign_in_at || null
  }));
  return NextResponse.json({ customers, total: customers.length });
}
