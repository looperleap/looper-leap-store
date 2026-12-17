import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!supabaseAdmin) {
    return NextResponse.json({ status: 'not_ready' }, {
      status: 503,
      headers: { 'Cache-Control': 'no-store, max-age=0' }
    });
  }

  const { error } = await supabaseAdmin
    .from('products')
    .select('id', { head: true, count: 'exact' });

  if (error) {
    return NextResponse.json({ status: 'not_ready' }, {
      status: 503,
      headers: { 'Cache-Control': 'no-store, max-age=0' }
    });
  }

  return NextResponse.json({ status: 'ready' }, {
    status: 200,
    headers: { 'Cache-Control': 'no-store, max-age=0' }
  });
}
