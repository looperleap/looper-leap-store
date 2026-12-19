import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/admin-auth';
import { parseCustomerListParams } from '@/lib/admin-customers.mjs';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized access' }, { status: 401 });
  }
  if (!supabaseAdmin) {
    return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
  }

  const parsed = parseCustomerListParams(new URL(request.url).searchParams);
  if (parsed.error) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { page, pageSize, search, sortBy, sortDirection, emailStatus } = parsed.value;
  const { data, error } = await supabaseAdmin.rpc('admin_list_customers', {
    p_page: page,
    p_page_size: pageSize,
    p_search: search,
    p_sort_by: sortBy,
    p_sort_direction: sortDirection,
    p_email_status: emailStatus
  });

  if (error || !data || !Array.isArray(data.customers)) {
    console.error('Admin customers GET error:', error || 'Invalid pagination RPC response');
    return NextResponse.json({ error: 'Could not load customers.' }, { status: 500 });
  }

  return NextResponse.json(
    {
      customers: data.customers,
      total: Number(data.total) || 0,
      page: Number(data.page) || page,
      page_size: Number(data.page_size) || pageSize,
      total_pages: Number(data.total_pages) || 0
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
